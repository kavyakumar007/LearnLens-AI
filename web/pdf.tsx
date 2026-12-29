import { useState, useEffect, useRef } from "react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;
export default function Pdf({
  url,
  initial,
}: {
  url: string;
  initial: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [page, P] = useState(initial),
    [total, T] = useState(0),
    [status, S] = useState("Loading page…");
  function navigate(next: number) {
    S("Loading page…");
    P(next);
  }
  useEffect(() => {
    let active = true;
    S("Loading page…");
    const loader = getDocument({ url, withCredentials: true });
    async function render() {
      const doc = await loader.promise;
      if (!active) return;
      T(doc.numPages);
      const pdf = await doc.getPage(page);
      if (!active) return;
      const raw = pdf.getViewport({ scale: 1 });
      const viewport = pdf.getViewport({
        scale: Math.min(2, 1800 / Math.max(raw.width, raw.height)),
      });
      let target = document.createElement("canvas");
      target.width = viewport.width;
      target.height = viewport.height;
      await pdf.render({ canvas: target, viewport }).promise;
      if (!active || !canvas.current) return;
      canvas.current.width = target.width;
      canvas.current.height = target.height;
      canvas.current.getContext("2d")!.drawImage(target, 0, 0);
      S("");
    }
    render().catch(() => {
      if (active)
        S(
          "Preview unavailable. Download the original or read the extracted text.",
        );
    });
    return () => {
      active = false;
      void loader.destroy();
    };
  }, [url, page]);
  return (
    <>
      <div className="row">
        <button disabled={page === 1} onClick={() => navigate(page - 1)}>
          Previous
        </button>
        <b>
          Page {page} of {total || "…"}
        </b>
        <button disabled={page >= total} onClick={() => navigate(page + 1)}>
          Next
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      <div style={{ maxHeight: "53vh", overflow: "auto" }}>
        <canvas
          key={url + ":" + page}
          hidden={!!status}
          style={{ width: "100%" }}
          ref={canvas}
          aria-label={"PDF page " + page}
        />
      </div>
      <a href={url + "#page=" + page} target="_blank" rel="noreferrer">
        Open original page
      </a>
    </>
  );
}
