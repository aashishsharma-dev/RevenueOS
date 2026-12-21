#!/bin/bash
# Optional Intel Mac runtime. No global installation or account needed.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -sm)" != "Darwin x86_64" ]; then
    echo 'This installer targets Intel macOS. Use make run for rules on other systems.' >&2
    exit 1
fi
mkdir -p .runtime/ai
cd .runtime/ai
fetch_verified() {
    local file="$1" digest="$2" url="$3"
    if [ -f "$file" ] && echo "$digest  $file" | shasum -a 256 -c -; then return; fi
    curl --fail --location --proto '=https' --retry 2 "$url" -o "$file.part"
    echo "$digest  $file.part" | shasum -a 256 -c -
    mv "$file.part" "$file"
}
fetch_verified runtime.zip 6ff7ba3d9f8150735bae762bc3040cced6fd5a6de8997bf6af2fc840a3b27327 \
    https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-macos-x64.zip
fetch_verified qwen.gguf 6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e \
    https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf
unzip -qo runtime.zip -d engine
