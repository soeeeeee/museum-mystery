#!/bin/zsh
cd "${0:A:h}" || exit 1
source ./mac-runtime.zsh || exit 1
if ! node_ready; then
  install_runtime node || exit 1
  rehash
  node_ready || exit 1
fi
unset RENDER
export PORT=3000
export INVITE=$(node -p 'require("node:crypto").randomBytes(5).toString("hex")')
[[ -n $INVITE ]] || exit 1
echo "本次开房口令：$INVITE （请在大厅展开「开房口令」填写）"
echo '异地玩：再双击「🌐 开启互联网分享」，从生成的网址开房。'
echo '仅本机预览：http://127.0.0.1:3000 。保持窗口打开，按 Control+C 结束。'
exec caffeinate -i node server.js
