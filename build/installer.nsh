; Included by electron-builder's NSIS installer (nsis.include defaults to build/installer.nsh).

; Windows keeps shortcut icons in an icon cache. After an install or update over an older copy, the
; desktop and Start menu shortcuts can keep showing the old (default Electron) icon. Telling Explorer
; that file associations changed makes it reload them, so the shortcuts show Paperboard's icon.
!macro customInstall
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
!macroend

!macro customUnInstall
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
!macroend
