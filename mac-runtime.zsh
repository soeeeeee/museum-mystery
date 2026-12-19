export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

node_ready() {
  node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)' 2>/dev/null
}

install_runtime() {
  local formula="$1"
  if ! command -v brew >/dev/null; then
    echo '自动安装需要 Homebrew。首次请按 https://brew.sh/ 的官方说明安装，随后重新双击。'
    return 1
  fi
  read -q "answer?通过 Homebrew 安装 ${formula}？按 y 同意，其它键取消：" || return 1
  printf '\n'
  brew install "$formula"
}
