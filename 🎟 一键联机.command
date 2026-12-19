#!/bin/zsh
cd "${0:A:h}" || exit 1
source ./mac-runtime.zsh || exit 1
if ! node_ready; then
  install_runtime node || exit 1
  rehash
  node_ready || exit 1
fi
if ! command -v cloudflared >/dev/null; then
  install_runtime cloudflared || exit 1
  rehash
fi
[[ -f pages/0-1.jpg && -f pages/2-7-cut.jpg ]] || { echo '缺少素材，请完整解压包含剧本的游戏包。'; exit 1; }
echo '将通过临时网址向互联网开放游戏。请只把房间邀请发给信任的人。'
read -q 'answer?确认开启？按 y 继续：' || exit 0
printf '\n'
unset RENDER
export PORT=3000
export INVITE=$(node -p 'require("node:crypto").randomBytes(5).toString("hex")')
[[ -n $INVITE ]] || exit 1
if curl -sS --max-time 2 http://127.0.0.1:3000/ >/dev/null 2>&1; then
  echo '3000 端口已占用。请先退出原有游戏或服务，再试一次。'
  exit 1
fi
node server.js &
game_pid=$!
caffeinate -i -w "$game_pid" &
trap 'kill "$game_pid" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
for attempt in {1..30}; do
  kill -0 "$game_pid" 2>/dev/null || exit 1
  curl -fsS --max-time 1 http://127.0.0.1:3000/ >/dev/null 2>&1 && break
  sleep .2
done
curl -fsS --max-time 1 http://127.0.0.1:3000/ >/dev/null 2>&1 || { echo '游戏启动失败。'; exit 1; }
echo "本次开房口令：$INVITE。请打开下方 trycloudflare.com 网址开房或使用续玩凭证。"
echo '结束前请双方保存各自的续玩凭证。按 Control+C 结束。'
cloudflared tunnel --url http://127.0.0.1:3000
