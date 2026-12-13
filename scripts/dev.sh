#!/usr/bin/env bash
# One entry point for the local dev loop, so nobody re-derives it under pressure.
#
#   scripts/dev.sh status     what is running, and who owns each port
#   scripts/dev.sh stop       stop what this script started; report anything
#                             else holding this checkout's ports
#   scripts/dev.sh web        stop, start emulators + web, seed
#   scripts/dev.sh android    stop, start emulators + Metro for the device build
#   scripts/dev.sh ios        stop, start emulators + web + Metro, seed, launch the
#                             simulator app (add --build to compile and install first).
#                             On Linux there is no Xcode: it checks the machine
#                             (`sabeel-ci iphone-linux doctor`), brings up the same
#                             stack and stops there; the phone is x86Sim's
#   scripts/dev.sh e2e        stop, then run the full suite (it manages its own)
#
# Why this exists: half a dozen debugging sessions were lost to a stale emulator
# or Metro holding a port, which fails in ways that look like application bugs —
# "Could not start Authentication Emulator, port taken", or worse, a dev server
# that answers on the web port while serving code from another checkout.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

# This checkout's block, from ci-tools (`sabeel-ci ports` prints one
# "<port> <name>" per line): what `stop` verifies. No port is stated here;
# `sabeel-ci check-app` fails a script that states one.
PORTS=()
while read -r port _; do PORTS+=("$port"); done < <(npx --no sabeel-ci ports)
if [ "${#PORTS[@]}" -eq 0 ]; then
  echo "dev.sh: sabeel-ci ports gave no ports (npm ci first?)" >&2
  exit 1
fi
FIRESTORE_PORT=$(npx --no sabeel-ci ports firestore)
WEB_PORT=$(npx --no sabeel-ci ports web)
# Machine-wide, shared by every React Native checkout: the Android emulator
# reaches the host's Metro at 10.0.2.2 on this port, so it cannot move.
# Nothing here frees it: the holder may be another repo's session.
METRO_PORT=$(npx --no sabeel-ci ports metro)

# The iOS simulator to drive. A name, not a UDID, so it survives a wiped device
# set; override for a different size without editing this file.
IOS_SIM="${SK_IOS_SIM:-iPhone 17 Pro}"
# No `.debug` suffix on iOS, unlike Android: the simulator build installs under
# the same bundle id as the App Store build, because they never coexist.
IOS_BUNDLE_ID="com.sabeelinstitute.kanban"

# ci-tools' process helpers (README, "Shell helpers for an app's scripts"):
# dev_launch starts each job in a process group of its own, recorded in
# .dev-pids, and dev_stop stops exactly those, never by port or by name.
# shellcheck source=/dev/null
. node_modules/@sabeel-institute/ci-tools/scripts/lib/procs.sh
if [ -z "$PORT_TOOL" ]; then
  echo "dev.sh: neither ss nor lsof found; cannot inspect ports" >&2
  exit 1
fi
ROOT=$(pwd -P)
PIDS=.dev-pids
LOGS=shots
launch() { dev_launch "$PIDS" "$LOGS/dev-$1.log" "${@:2}"; }
stop() { dev_stop "$PIDS" "$ROOT" "${PORTS[@]}"; }

# Until Metro holds its port.
wait_metro() {
  for _ in $(seq 1 40); do [ -n "$(port_pids "$METRO_PORT")" ] && return 0; sleep 3; done
  echo "  Metro never came up (log: $LOGS/dev-metro.log)" >&2
  return 1
}

# Emulators, the web dev server, and the seed. The seed signs in through the
# web app, after onUserCreate is loaded: an account signed in before it never
# gets its user doc, and the app shows Wrong account for good.
web_stack() {
  launch emulators npm run emulators
  launch web npm run dev:web
  dev_wait_url "http://127.0.0.1:${FIRESTORE_PORT}/" firestore || return 1
  dev_wait_url "http://127.0.0.1:${WEB_PORT}/" web || return 1
  dev_wait_auth_trigger "$LOGS/dev-emulators.log" || return 1
  npm run seed
}

case "${1:-status}" in
  status) npx --no sabeel-ci listeners ;;
  stop)   echo "Stopping:"; stop ;;
  web)
    echo "Stopping:"; stop || exit 1
    web_stack || exit 1
    echo "Ready: http://127.0.0.1:${WEB_PORT}  (logs: $LOGS/dev-emulators.log $LOGS/dev-web.log)"
    ;;
  android)
    echo "Stopping:"; stop || exit 1
    npx --no sabeel-ci preflight-metro || exit 1
    launch emulators npm run emulators
    dev_wait_url "http://127.0.0.1:${FIRESTORE_PORT}/" firestore || exit 1
    dev_wait_auth_trigger "$LOGS/dev-emulators.log" || exit 1
    launch metro bash -c \
      "cd app && exec env EXPO_PUBLIC_USE_EMULATORS=1 npx expo start --dev-client --port $METRO_PORT"
    wait_metro || exit 1
    echo "Metro on $METRO_PORT (log: $LOGS/dev-metro.log). Launch the installed dev build."
    ;;
  ios)
    echo "Stopping:"; stop || exit 1
    # Before anything starts: a low inotify limit kills the emulators, Metro and
    # the web server below with EMFILE once the phone boots, each naming its own file.
    if [ "$(uname)" = Linux ]; then npx --no sabeel-ci iphone-linux doctor || exit 1; fi
    npx --no sabeel-ci preflight-metro || exit 1
    # The web server is not optional here even though nothing iOS uses it:
    # `seed-emulators.mjs` seeds by DRIVING the web app in a browser, so no web server
    # means no seed, and the simulator comes up signed in to an empty project.
    web_stack || exit 1
    launch metro bash -c \
      "cd app && exec env EXPO_PUBLIC_USE_EMULATORS=1 npx expo start --port $METRO_PORT"
    wait_metro || exit 1

    if [ "$(uname)" = Linux ]; then
      echo "Emulators, web, seed and Metro ($METRO_PORT) are up. The phone is x86Sim's: npx sabeel-ci iphone-linux start, then iphone-linux build or app (docs/DEV-TOOLING.md, \"An iPhone on Linux\")."
      echo "  logs: $LOGS/dev-emulators.log $LOGS/dev-web.log $LOGS/dev-metro.log"
      exit 0
    fi

    # Ask the STATE, rather than inferring it from bootstatus's exit code.
    # `bootstatus || boot` looks equivalent and is not: bootstatus also fails
    # when it is interrupted, and the fallback then tries to boot a device that
    # is already up, which errors with "Unable to boot device in current state:
    # Booted" and stops the script for no reason.
    if ! xcrun simctl list devices | grep -q "$IOS_SIM (.*) (Booted)"; then
      xcrun simctl boot "$IOS_SIM" || exit 1
    fi
    xcrun simctl bootstatus "$IOS_SIM" -b >/dev/null 2>&1 || true

    if [ "${2:-}" = "--build" ] \
       || ! xcrun simctl get_app_container "$IOS_SIM" "$IOS_BUNDLE_ID" >/dev/null 2>&1; then
      echo "Building for the simulator (first run takes a while)..."
      # `|| true`: expo run:ios exits 1 on a PERFECTLY GOOD build. Its last act is
      # `ensureSimulatorAppRunning`, which shells out to osascript to raise the
      # Simulator window, and AppleScript automation is not permitted from a
      # non-GUI shell. The app is compiled, signed and installed by then.
      ( cd app && EXPO_PUBLIC_USE_EMULATORS=1 npx expo run:ios --device "$IOS_SIM" ) || true
      # So verify the INSTALL, never that exit code.
      xcrun simctl get_app_container "$IOS_SIM" "$IOS_BUNDLE_ID" >/dev/null 2>&1 || {
        echo "  build did NOT install $IOS_BUNDLE_ID — read the error above" >&2; exit 1; }
    fi

    # Sign the app OUT before launching, by clearing its data container.
    #
    # Every run above wipes the emulators and re-seeds, so each seed mints NEW
    # uids. But the app persists its Firebase session in AsyncStorage — on
    # purpose, or a restart would sign you out (app/src/firebase.ts) — and that
    # persistence SURVIVES the backend being wiped. What is left is an auth
    # session whose uid has no user doc, which the app correctly reads as an
    # account outside the org and shows as **Wrong account**, with only a Sign
    # out button. It looks like the domain check is broken. It is not: the client
    # is simply older than the backend.
    xcrun simctl terminate "$IOS_SIM" "$IOS_BUNDLE_ID" >/dev/null 2>&1 || true
    APP_DATA="$(xcrun simctl get_app_container "$IOS_SIM" "$IOS_BUNDLE_ID" data 2>/dev/null || true)"
    # `:?` so an empty path can never turn this into `rm -rf /Documents`.
    if [ -n "$APP_DATA" ] && [ -d "$APP_DATA" ]; then
      rm -rf "${APP_DATA:?}/Documents" "${APP_DATA:?}/Library"
    fi

    # Launch through simctl rather than letting expo do it, for the same reason.
    xcrun simctl launch "$IOS_SIM" "$IOS_BUNDLE_ID" >/dev/null || exit 1
    open -a Simulator 2>/dev/null || true
    echo "Ready on $IOS_SIM. Tap 'faisal' on the dev sign-in row (already an admin)."
    echo "  logs: $LOGS/dev-emulators.log $LOGS/dev-web.log $LOGS/dev-metro.log"
    echo "  to script the UI: idb_companion --udid \$(xcrun simctl list devices | \\"
    echo "    grep -m1 '$IOS_SIM (' | grep -oE '[0-9A-F-]{36}')  # then: idb connect localhost <port>"
    ;;
  e2e)
    echo "Stopping:"; stop || exit 1
    exec bash scripts/e2e.sh
    ;;
  *) sed -n '2,12p' "$0"; exit 1 ;;
esac
