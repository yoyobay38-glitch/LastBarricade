"""Reproduce the v07 candidate from authorized local v06 working files.

Run with Blender 5.3.0 in background mode. The only persistent output, if
requested, is a new GLB. This script never modifies an existing model.
"""
import hashlib
from pathlib import Path
import runpy
import shutil
import sys
import tempfile

HERE = Path(__file__).resolve().parent
EXPECTED = "658a91c1a5ea1fe8ee96a4ea5f449aea4a8b053d4376e1d8c8e37c2f570b80d5"
SOURCE = "Source/Heroine_Eyes_Prototype_v04.glb"
INPUTS = {
    SOURCE: "f55ee7a4d78fe4ce3bb8f540c57a7d0b79a93dc643194f9273b4a216892a644b",
    "Transfer/v06/v06.npz": "d88168380bf98ec458ba1b00b06b1910be3ce11ffbfff0261fb2970ca9fecd3f",
    "Reports/v06/v06_layout.json": "172e0e0e2386538c34234a021d04e9f08655b940bd487244562612747e2b2698",
    "Output/v06_Review/Scripts/guard.json": "7f7fdc6e1647138bb8ce64165b32c7d37015700346e93481e86602abd44b07ac",
}


def check(path, expected):
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"{path.name}: unexpected SHA-256 {actual}")


def build(project, output):
    if not __debug__:
        raise RuntimeError("Run without -O so geometry checks stay enabled")
    if output and (output.suffix.lower() != ".glb" or output.exists()):
        raise ValueError("Choose a new GLB path")
    sys.dont_write_bytecode = True
    with tempfile.TemporaryDirectory(prefix="v07_") as folder:
        root = Path(folder)
        release = root / "Output/v07_Review"
        scripts = release / "Scripts"
        for name in ("Scripts", "Source", "Prototypes/v07", "Reports/v07",
                     "Transfer/v07", "Output/v07_Review/Inputs", "Output/v07_Review/Scripts"):
            (root / name).mkdir(parents=True)
        for key, sha in INPUTS.items():
            dest = release / "Inputs" / Path(key).name
            if key == SOURCE:
                dest = root / key
            elif key.endswith("/guard.json"):
                dest = scripts / "guard.json"
            shutil.copyfile(project / key, dest)
            check(dest, sha)
        for name in ("atlas", "base", "ctx", "guides", "polish", "transfer_v07", "data_h"):
            dest = root / "Scripts" if name == "data_h" else scripts
            shutil.copyfile(HERE / "Scripts" / (name + ".py"), dest / (name + ".py"))
        sys.path.insert(0, str(scripts))
        sys.argv = ["rebuild", "--", "i08"]
        for name in ("atlas", "polish"):
            runpy.run_path(str(scripts / (name + ".py")), run_name="__main__")
        glb = root / "Prototypes/v07/i08.glb"
        check(glb, EXPECTED)
        if output:
            with output.open("xb") as writer, glb.open("rb") as reader:
                shutil.copyfileobj(reader, writer)
            check(output, EXPECTED)
        print("Verified v07 i08", EXPECTED)


if __name__ == "__main__":
    project_dir, target = sys.argv[sys.argv.index("--") + 1:]
    build(Path(project_dir).resolve(), None if target == "--check" else Path(target).resolve())
