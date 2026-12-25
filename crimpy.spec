# Recette PyInstaller : pyinstaller crimpy.spec  ->  dist/Crimpy.exe
import re
import sys
from pathlib import Path

VERSION = re.search(r'^VERSION = "([\d.]+)"', Path("app.py").read_text(encoding="utf-8"), re.M).group(1)
infos = None
if sys.platform == "win32":
    from PyInstaller.utils.win32.versioninfo import (
        FixedFileInfo, StringFileInfo, StringStruct, StringTable, VarFileInfo, VarStruct, VSVersionInfo,
    )

    n = tuple(int(x) for x in (VERSION + ".0.0.0").split(".")[:4])
    textes = {
        "ProductName": "Crimpy",
        "FileDescription": "Crimpy, éditeur de plans de câbles",
        "FileVersion": VERSION,
        "ProductVersion": VERSION,
        "OriginalFilename": "Crimpy.exe",
    }
    infos = VSVersionInfo(
        ffi=FixedFileInfo(filevers=n, prodvers=n),
        kids=[
            StringFileInfo([StringTable("040C04B0", [StringStruct(k, v) for k, v in textes.items()])]),
            VarFileInfo([VarStruct("Translation", [0x040C, 1200])]),
        ],
    )

a = Analysis(
    ["app.py"],
    datas=[
        ("templates", "templates"),
        ("static", "static"),
        ("exemples", "exemples"),
        ("data/connecteurs.json", "data"),
    ],
    excludes=["tkinter", "unittest", "pydoc"],
)
exe = EXE(
    PYZ(a.pure),
    a.scripts,
    a.binaries,
    a.datas,
    name="Crimpy",
    icon="static/img/crimpy.ico",
    version=infos,
    console=False,
    upx=False,
)
