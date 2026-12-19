#!/bin/zsh
cd "${0:A:h}" || exit 1
source ./mac-runtime.zsh || exit 1
if ! command -v cloudflared >/dev/null; then
  install_runtime cloudflared || exit 1
  rehash
fi
if ! curl -fsS --max-time 3 http://127.0.0.1:3000/ | grep -q '收藏馆怪谈夜'; then
  echo '未找到游戏，请先双击「🚀 启动游戏」，确认启动成功。'
  exit 1
fi
echo '这会向互联网开放本机游戏。请只把邀请发给信任的人。'
read -q 'answer?确认开启分享？按 y 继续，其他键取消：' || exit 0
echo '\n请打开下方 https://…trycloudflare.com 网址，用第一个窗口的口令开房。按 Control+C 停止分享。'
exec cloudflared tunnel --url http://127.0.0.1:3000
