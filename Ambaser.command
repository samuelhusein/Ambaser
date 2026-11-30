#!/bin/zsh -il
# Double-click on macOS to build and start Ambaser. A shortcut (symlink) to this file works too.
# The shell is a login, interactive one so that npm is found when it was installed with nvm or similar.
cd "${0:A:h}" || exit 1 # the folder of the real file, not of the shortcut
[ -d node_modules ] || npm install || { read "?npm install gagal. Tekan Enter untuk menutup."; exit 1; }
npm start || { read "?Ambaser gagal dijalankan. Tekan Enter untuk menutup."; exit 1; }
