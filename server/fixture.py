"""Build a synthetic two-page PDF for a private smoke test."""

import argparse

from reportlab.pdfgen.canvas import Canvas

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output")
    p = Canvas(parser.parse_args().output)
    p.drawString(60, 720, "Operating systems and resource management")
    p.showPage()
    p.drawString(
        60,
        720,
        "Deadlock is a state where processes wait indefinitely for resources held by each other.",
    )
    p.save()
