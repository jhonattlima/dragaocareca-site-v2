import { useEffect, useState, type RefObject } from 'react';
import { shareCaption, shareUrl, telegramShareHref, whatsappShareHref } from '../lib/share';
import { copyPngDataUrl, dataUrlToBlob, dataUrlToFile, downloadDataUrl, fileNameFor, posterToPng } from '../lib/share-png';
import type { MemberEntry } from '../lib/types';

export function ShareButton({
  entry,
  artRef,
}: {
  entry: MemberEntry;
  artRef: RefObject<HTMLElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const url = origin ? shareUrl(entry.id, origin) : '';
  const caption = origin ? shareCaption(entry, origin) : '';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copie o link do pergaminho:', url);
    }
    setNote('Link copiado.');
  }

  async function makePng() {
    if (!artRef.current) throw new Error('card');
    return posterToPng(artRef.current);
  }

  async function copyPng() {
    setBusy(true);
    setNote('Gerando o pergaminho...');
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('clipboard');
      }
      const pngPromise = makePng().then(dataUrlToBlob);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngPromise })]);
      setNote('PNG copiado.');
    } catch {
      try {
        await copyPngDataUrl(await makePng());
        setNote('PNG copiado.');
      } catch {
        setNote('Não deu para copiar o PNG neste navegador. Use Baixar PNG.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function downloadPng() {
    setBusy(true);
    setNote('Gerando o pergaminho...');
    try {
      const dataUrl = await makePng();
      downloadDataUrl(dataUrl, fileNameFor(entry.name));
      setNote('PNG baixado.');
    } catch {
      setNote('Não deu para gerar o PNG. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  async function shareInstagram() {
    setBusy(true);
    setNote('Preparando a imagem para o Instagram...');
    try {
      const dataUrl = await makePng();
      const file = dataUrlToFile(dataUrl, fileNameFor(entry.name));
      try {
        await navigator.clipboard.writeText(caption);
      } catch {
        /* o app ainda abre */
      }
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Top 5 de ${entry.name}`,
          text: caption,
        });
        setNote('Escolha o Instagram na lista. A legenda já está copiada.');
        return;
      }
      downloadDataUrl(dataUrl, fileNameFor(entry.name));
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      setNote('Imagem salva e legenda copiada. Publique no Instagram.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setNote('');
        return;
      }
      setNote('Não deu para preparar o Instagram. Use o PNG e cole o link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
        Compartilhar
      </button>
      {open ? (
        <div className="share-sheet-back" onClick={() => setOpen(false)} role="presentation">
          <div
            className="share-sheet"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-labelledby="share-sheet-title"
          >
            <h2 id="share-sheet-title">Compartilhar o card</h2>
            <p className="share-sheet-lead">Mande o pergaminho ou a imagem do Top 5.</p>
            <div className="share-sheet-grid">
              <button type="button" className="ghost-btn" disabled={busy || !url} onClick={() => void copyLink()}>
                Copiar link
              </button>
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void copyPng()}>
                Copiar PNG
              </button>
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void downloadPng()}>
                Baixar PNG
              </button>
              <a
                className="ghost-btn"
                href={origin ? whatsappShareHref(entry, origin) : '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void shareInstagram()}>
                Instagram
              </button>
              <a
                className="ghost-btn"
                href={origin ? telegramShareHref(entry, origin) : '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                Telegram
              </a>
            </div>
            {note ? <p className="hint">{note}</p> : null}
            <div className="form-actions">
              <button type="button" className="ghost-btn" onClick={() => setOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
