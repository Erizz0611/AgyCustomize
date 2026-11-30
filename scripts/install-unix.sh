#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PAYLOAD_JS="$REPO_ROOT/dist/theme_payload.js"
PID_FILE="$REPO_ROOT/daemon.pid"
LOG_FILE="$REPO_ROOT/daemon.log"

SERVICE_LABEL="io.hoseki.agy-customize"
SYSTEMD_UNIT="agy-customize.service"

resolve_bin() {
    local os_name arch_name candidate
    os_name="$(uname -s)"
    arch_name="$(uname -m)"
    case "$os_name:$arch_name" in
        Darwin:arm64|Darwin:aarch64)
            candidate="$REPO_ROOT/bin/agy-customize-darwin-arm64"
            ;;
        Linux:x86_64|Linux:amd64)
            candidate="$REPO_ROOT/bin/agy-customize-linux-x86_64"
            ;;
        Linux:aarch64|Linux:arm64)
            candidate="$REPO_ROOT/bin/agy-customize-linux-aarch64"
            ;;
        *)
            candidate="$REPO_ROOT/target/release/agy-customize"
            ;;
    esac
    if [ -f "$candidate" ]; then
        printf '%s' "$candidate"
    elif [ -f "$REPO_ROOT/target/release/agy-customize" ]; then
        printf '%s' "$REPO_ROOT/target/release/agy-customize"
    else
        printf '%s' "$candidate"
    fi
}

BIN_PATH="$(resolve_bin)"

ensure_binary() {
    if [ -f "$BIN_PATH" ]; then
        chmod +x "$BIN_PATH" 2>/dev/null || true
        if [ "$(uname -s)" = "Darwin" ] && command -v xattr >/dev/null 2>&1; then
            xattr -d com.apple.quarantine "$BIN_PATH" 2>/dev/null || true
        fi
    fi
    if [ -x "$BIN_PATH" ] && [ "${1:-}" != "--rebuild" ]; then
        return 0
    fi
    if [ ! -f "$REPO_ROOT/Cargo.toml" ]; then
        echo "[install-unix] Error: prebuilt binary not found for $(uname -s)/$(uname -m) at $BIN_PATH" >&2
        exit 1
    fi
    if ! command -v cargo >/dev/null 2>&1; then
        echo "[install-unix] Error: cargo not found and $BIN_PATH missing. Install Rust toolchain first." >&2
        exit 1
    fi
    echo "[install-unix] Building release binary (cargo build --release)..."
    (cd "$REPO_ROOT" && cargo build --release)
    BIN_PATH="$REPO_ROOT/target/release/agy-customize"
}

ensure_payload() {
    if [ -f "$PAYLOAD_JS" ]; then
        return 0
    fi
    echo "[install-unix] Building dist/theme_payload.js via agy-customize build..."
    (cd "$REPO_ROOT" && "$BIN_PATH" build)
}

stop_existing_pid() {
    if [ -f "$PID_FILE" ]; then
        local old_pid
        old_pid="$(tr -d '[:space:]' < "$PID_FILE" || true)"
        if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null; then
            echo "[install-unix] Stopping existing daemon (PID $old_pid)..."
            kill "$old_pid" 2>/dev/null || true
            sleep 0.4
        fi
        rm -f "$PID_FILE"
    fi
}

install_macos() {
    local plist_dir="$HOME/Library/LaunchAgents"
    local plist_path="$plist_dir/$SERVICE_LABEL.plist"
    mkdir -p "$plist_dir"

    local uid_num
    uid_num="$(id -u)"
    launchctl bootout "gui/$uid_num/$SERVICE_LABEL" >/dev/null 2>&1 || launchctl unload "$plist_path" >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
        if ! launchctl print "gui/$uid_num/$SERVICE_LABEL" >/dev/null 2>&1; then
            break
        fi
        sleep 0.2
    done
    stop_existing_pid

    cat > "$plist_path" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$SERVICE_LABEL</string>
    <key>ProgramArguments</key>
    <array>
        <string>$BIN_PATH</string>
        <string>daemon</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$REPO_ROOT</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$LOG_FILE</string>
    <key>StandardErrorPath</key>
    <string>$LOG_FILE</string>
</dict>
</plist>
EOF

    if launchctl bootstrap "gui/$uid_num" "$plist_path" >/dev/null 2>&1; then
        echo "[install-unix] LaunchAgent loaded via bootstrap: $plist_path"
    else
        launchctl load -w "$plist_path"
        echo "[install-unix] LaunchAgent loaded: $plist_path"
    fi
}

install_linux() {
    if command -v systemctl >/dev/null 2>&1 && systemctl --user status >/dev/null 2>&1; then
        local unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
        local unit_path="$unit_dir/$SYSTEMD_UNIT"
        mkdir -p "$unit_dir"

        cat > "$unit_path" <<EOF
[Unit]
Description=agy-customize Antigravity Theme Daemon
After=graphical-session.target

[Service]
Type=simple
WorkingDirectory=$REPO_ROOT
ExecStart=$BIN_PATH daemon
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF

        systemctl --user daemon-reload
        systemctl --user enable --now "$SYSTEMD_UNIT"
        echo "[install-unix] systemd user service active: $unit_path"
    else
        echo "[install-unix] systemd --user unavailable; starting background process with nohup."
        nohup "$BIN_PATH" daemon >> "$LOG_FILE" 2>&1 &
        echo "[install-unix] Daemon started (PID $!). Logs: $LOG_FILE"
    fi
}

cmd="${1:-install}"
case "$cmd" in
    build)
        ensure_binary
        (cd "$REPO_ROOT" && exec "$BIN_PATH" build)
        ;;
    verify)
        ensure_binary
        (cd "$REPO_ROOT" && exec "$BIN_PATH" verify)
        ;;
    uninstall)
        ensure_binary
        (cd "$REPO_ROOT" && exec "$BIN_PATH" uninstall)
        ;;
    --foreground|foreground|run)
        ensure_binary
        ensure_payload
        stop_existing_pid
        export AGY_DAEMON_STDOUT=1
        exec "$BIN_PATH" daemon
        ;;
    stop)
        if [ "$(uname -s)" = "Darwin" ]; then
            launchctl bootout "gui/$(id -u)/$SERVICE_LABEL" >/dev/null 2>&1 || true
        elif command -v systemctl >/dev/null 2>&1; then
            systemctl --user stop "$SYSTEMD_UNIT" >/dev/null 2>&1 || true
        fi
        stop_existing_pid
        echo "[install-unix] Stopped."
        ;;
    status)
        if [ -f "$PID_FILE" ]; then
            pid="$(tr -d '[:space:]' < "$PID_FILE" || true)"
            if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
                echo "[install-unix] Running (PID $pid)"
                exit 0
            fi
        fi
        echo "[install-unix] Not running."
        exit 1
        ;;
    install)
        ensure_binary
        ensure_payload
        OS_NAME="$(uname -s)"
        case "$OS_NAME" in
            Darwin) install_macos ;;
            Linux)  stop_existing_pid; install_linux ;;
            *)
                stop_existing_pid
                echo "[install-unix] Unsupported OS '$OS_NAME' for auto-start; running in background."
                nohup "$BIN_PATH" daemon >> "$LOG_FILE" 2>&1 &
                ;;
        esac
        ;;
    *)
        echo "Usage: $0 [install|build|verify|uninstall|--foreground|stop|status]" >&2
        exit 2
        ;;
esac
