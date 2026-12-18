"""LoopLab: one command to import your workflow runs and open the dashboard.

    python looplab.py            import, then serve on http://127.0.0.1:8765 and open the browser
    python looplab.py --no-open  same, without opening a browser
    python looplab.py --import   import once and print the report, no server
    python looplab.py --full     re-read every source, ignoring the unchanged-file cache
    python looplab.py --share    also serve your local network, so a phone or tablet can open it (needs the printed link)
"""
import sys
import threading
import webbrowser

from evalapp import config, ingest, server


def main(argv):
    if "--import" in argv:
        ingest.run_import(full="--full" in argv)
        return
    port = config.PORT
    if "--port" in argv:
        port = int(argv[argv.index("--port") + 1])
    if "--full" in argv:
        ingest.run_import(full=True)
    share = "--share" in argv
    if "--no-open" not in argv:
        threading.Timer(1.5, lambda: webbrowser.open(f"http://127.0.0.1:{port}/")).start()
    server.serve(port=port, initial_import="--full" not in argv, share=share)


if __name__ == "__main__":
    main(sys.argv[1:])
