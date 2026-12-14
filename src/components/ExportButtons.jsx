import { useState } from 'react';
import { FileText, Image, Download } from 'lucide-react';
import { buildPdf, buildPng, saveFile } from '../lib/export';

/** PDF / PNG (and optional CSV) export buttons. makeDoc() returns the export doc shape; makeCsv() a Blob. */
export default function ExportButtons({ basename, makeDoc, makeCsv, onToast, disabled }) {
  const [busy, setBusy] = useState(false);
  const run = async (kind) => {
    setBusy(true);
    try {
      let blob;
      if (kind === 'csv') blob = makeCsv();
      else if (kind === 'pdf') blob = buildPdf(makeDoc());
      else blob = await buildPng(makeDoc());
      const res = await saveFile(`${basename}.${kind}`, blob);
      if (res === 'declined') onToast?.({ tone: 'warn', msg: 'Save cancelled.' });
      else onToast?.({ tone: 'ok', msg: `${basename}.${kind} ${res === 'saved' ? 'saved' : 'downloaded'}` });
    } catch (e) {
      onToast?.({ tone: 'warn', msg: e.message || 'Export failed' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex gap-1">
      {makeCsv && (
        <button className="btn-ghost !px-2 !py-1 text-xs" disabled={busy || disabled} onClick={() => run('csv')} title="Export CSV">
          <Download size={14} /> CSV
        </button>
      )}
      <button className="btn-ghost !px-2 !py-1 text-xs" disabled={busy || disabled} onClick={() => run('pdf')} title="Export PDF">
        <FileText size={14} /> PDF
      </button>
      <button className="btn-ghost !px-2 !py-1 text-xs" disabled={busy || disabled} onClick={() => run('png')} title="Export image">
        <Image size={14} /> PNG
      </button>
    </div>
  );
}
