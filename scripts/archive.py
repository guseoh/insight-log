"""Back up the local Compose database or restore a trusted dump to a new database."""
import argparse
from datetime import datetime
from pathlib import Path
import subprocess


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["backup", "restore"])
    parser.add_argument("file", type=Path)
    args = parser.parse_args()
    docker = ["docker", "compose", "exec", "-T", "mysql", "sh", "-ec"]
    root = Path(__file__).resolve().parents[1]
    if args.action == "backup":
        with args.file.open("xb") as stream:
            try:
                subprocess.run(docker + [
                    'export MYSQL_PWD="$MYSQL_PASSWORD"; exec mysqldump -u "$MYSQL_USER" '
                    '--single-transaction --no-tablespaces --set-gtid-purged=OFF '
                    '--default-character-set=utf8mb4 --hex-blob "$MYSQL_DATABASE"'
                ], check=True, stdout=stream, cwd=root)
            except BaseException:
                stream.close()
                args.file.unlink()
                raise
        print("Saved", args.file)
    else:
        db = datetime.now().strftime("insightlog_restore_%Y%m%d_%H%M%S")
        with args.file.open("rb") as stream:
            subprocess.run(docker + [
                'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; '
                f'mysql -uroot -e "CREATE DATABASE {db} CHARACTER SET utf8mb4"; '
                f'exec mysql --default-character-set=utf8mb4 -uroot {db}'
            ], check=True, stdin=stream, cwd=root)
        print("Restored to", db)


if __name__ == "__main__":
    main()
