#!/bin/bash
# Double-click to install for the current user only. Also used for DMG staging.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
umask 022
cd -P "$(dirname "$0")"
arch="@ARCH@"
sha="@PAYLOAD_SHA256@"
min="@MIN_MACOS@"
id="org.vibemotion.studio"
dest="$HOME/Applications"
mode=install
if [ "${1:-}" = --stage ] && [ "$#" = 2 ]; then
  mode=stage
  dest=$2
elif [ "$#" != 0 ]; then
  echo 'Usage: Install.command' >&2
  exit 2
fi
fail() { printf '\n安装未完成　%s\n' "$*" >&2; exit 1; }
printf '\nVibeMotion　·　macOS %s　·　%s\n\n' '@VERSION@' "$arch"
[ "$(uname -s)" = Darwin ] || fail '请在 Mac 上安装。'
chip=x64
if [ "$(sysctl -in hw.optional.arm64 2>/dev/null || true)" = 1 ] || [ "$(uname -m)" = arm64 ]; then chip=arm64; fi
[ "$chip" = "$arch" ] || fail "芯片不匹配。请改用 $chip 安装包。"
os=$(sw_vers -productVersion)
[ "${os%%.*}" -ge "$min" ] || fail "需要 macOS $min 或更新系统，当前版本是 $os。"
[ -f payload.zip ] && [ ! -L payload.zip ] || fail '请先完整解压下载的 ZIP，保留 Install.command 和 payload.zip 在同一个目录。'
echo '1/4　校验安装包…'
printf '%s  payload.zip\n' "$sha" | shasum -a 256 -c - || fail '校验未通过，请重新获取完整安装包。'
[ -n "$dest" ] && [ "${dest:0:1}" = / ] && [ "$dest" != / ] || fail '安装目录无效。'
mkdir -p "$dest"
[ -w "$dest" ] && [ ! -L "$dest" ] || fail '需要当前用户可写的本地目录。'
target="$dest/VibeMotion.app"
[ ! -L "$target" ] || fail '目标是符号链接，请先检查安装位置。'
if [ -e "$target" ]; then
  [ "$mode" = install ] && [ -d "$target" ] && [ "$(plutil -extract CFBundleIdentifier raw -o - "$target/Contents/Info.plist")" = "$id" ] || fail "目标位置已有其他文件，请移开它后重试。"
  printf '已经安装过 VibeMotion。请先退出程序，并等导出结束。\n将备份旧程序后安装新版，个人作品保留原位。继续请按 Y 后回车　'
  read -r answer || exit 1
  case "$answer" in y|Y) ;; *) echo '已取消。'; exit 0 ;; esac
  if pgrep -x VibeMotion >/dev/null; then fail '请先完全退出 VibeMotion。'; fi
fi
# A fresh sibling ensures the final rename is on this volume. Never remove an
# existing installation or user data, including after a failed signature check.
tmp=$(mktemp -d "$dest/.vm-install.XXXXXXXX")
cleanup() {
  case "$tmp" in "$dest"/.vm-install.????????) if [ -d "$tmp" ] && [ ! -L "$tmp" ]; then rm -rf -- "$tmp"; fi ;; esac
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
echo '2/4　准备桌面程序…'
ditto -x -k payload.zip "$tmp"
app="$tmp/VibeMotion.app"
res="$app/Contents/Resources/app"
[ -x "$app/Contents/MacOS/VibeMotion" ] && [ -x "$res/macos/vibemotion" ] && [ -s "$res/dist/index.html" ] || fail '可执行文件或界面缺失。请使用本地 APFS 卷。'
[ "$(plutil -extract CFBundleIdentifier raw -o - "$app/Contents/Info.plist")" = "$id" ] || fail '应用标识无效。'
echo '3/4　为本机组装的应用生成本地签名并验证…'
# Ad-hoc signatures only. No system security settings or trust store changes.
sign() { codesign --force --sign - --timestamp=none "$1"; }
sign "$res/node_modules/@esbuild/darwin-$arch/bin/esbuild"
sign "$res/node_modules/@rolldown/binding-darwin-$arch/rolldown-binding.darwin-$arch.node"
fw="$app/Contents/Frameworks"
while IFS= read -r -d '' bin; do sign "$bin"; done < <(find "$fw" -type f \( -name '*.dylib' -o -name 'chrome_crashpad_handler' -o -name 'app_shim_loader' -o -name 'ShipIt' \) -print0)
for nested in "$fw"/*.framework "$fw"/*.app; do
  [ ! -d "$nested" ] || sign "$nested"
done
sign "$app"
codesign --verify --deep --strict --verbose=1 "$app" || fail '签名自检失败，原程序和作品未改动。'
echo '4/4　检查本机运行时和组件…'
# Exercise the actual bundled Node host, SQLite, esbuild and native parser.
env -u NODE_OPTIONS -u NODE_PATH ELECTRON_RUN_AS_NODE=1 VM_DATA_ROOT="$tmp/Test Store" "$app/Contents/MacOS/VibeMotion" "$res/macos/check.mjs"
old=''
if [ -e "$target" ]; then
  [ "${answer:-}" = Y ] || [ "${answer:-}" = y ] || fail '安装位置已被占用。'
  old="$dest/VibeMotion-backup-$(date +%Y%m%d-%H%M%S).app"
  [ ! -e "$old" ] && [ ! -L "$old" ] || fail '备份位置已被占用。'
  mv "$target" "$old"
fi
if ! mv "$app" "$target"; then
  if [ -n "$old" ] && [ ! -e "$target" ]; then mv "$old" "$target"; fi
  fail '无法完成安装，请检查目录权限和磁盘空间。'
fi
printf '\n已生成　%s\n' "$target"
if [ -n "$old" ]; then printf '旧版备份　%s\n' "$old"; fi
if [ "$mode" = install ]; then
  echo '可在个人主目录的「应用程序」中打开 VibeMotion。'
  if ! /usr/bin/open "$target"; then
    echo '安装已完成，但未能启动。请核实来源并遵循 macOS 安全提示。' >&2
    exit 1
  fi
fi
