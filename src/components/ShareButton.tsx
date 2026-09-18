import { useEffect, useState, type RefObject } from 'react';
import { shareCaption, shareUrl, telegramShareHref, whatsappShareHref } from '../lib/share';
import {
  copyPngDataUrl,
  dataUrlToBlob,
  dataUrlToFile,
  downloadDataUrl,
  fileNameFor,
  posterToInstagramPng,
  posterToPng,
} from '../lib/share-png';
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

  async function shareImage(
    dataUrl: string,
    fileName: string,
    fallbackHref?: string,
  ): Promise<'shared' | 'saved'> {
    const file = dataUrlToFile(dataUrl, fileName);
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      /* a imagem ainda segue */
    }
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `Top 5 de ${entry.name}`,
        text: caption,
      });
      return 'shared';
    }
    downloadDataUrl(dataUrl, fileName);
    if (fallbackHref) {
      window.open(fallbackHref, '_blank', 'noopener,noreferrer');
    }
    return 'saved';
  }

  async function shareWhatsApp() {
    setBusy(true);
    setNote('Preparando a imagem para o WhatsApp...');
    try {
      const dataUrl = await makePng();
      const result = await shareImage(dataUrl, fileNameFor(entry.name), origin ? whatsappShareHref(entry, origin) : undefined);
      setNote(
        result === 'shared'
          ? 'Escolha o WhatsApp na lista. A imagem e a legenda vão juntas.'
          : 'Imagem baixada e legenda copiada. Anexe o PNG no WhatsApp.',
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setNote('');
        return;
      }
      setNote('Não deu para preparar o WhatsApp. Use Baixar PNG e cole a legenda.');
    } finally {
      setBusy(false);
    }
  }

  async function shareTelegram() {
    setBusy(true);
    setNote('Preparando a imagem para o Telegram...');
    try {
      const dataUrl = await makePng();
      const result = await shareImage(dataUrl, fileNameFor(entry.name), origin ? telegramShareHref(entry, origin) : undefined);
      setNote(
        result === 'shared'
          ? 'Escolha o Telegram na lista. A imagem e a legenda vão juntas.'
          : 'Imagem baixada e legenda copiada. Anexe o PNG no Telegram.',
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setNote('');
        return;
      }
      setNote('Não deu para preparar o Telegram. Use Baixar PNG e cole a legenda.');
    } finally {
      setBusy(false);
    }
  }

  async function shareInstagram() {
    setBusy(true);
    setNote('Preparando a imagem 4:5 para o Instagram...');
    try {
      if (!artRef.current) throw new Error('card');
      const dataUrl = await posterToInstagramPng(artRef.current);
      const result = await shareImage(dataUrl, fileNameFor(entry.name, 'instagram'), 'https://www.instagram.com/');
      setNote(
        result === 'shared'
          ? 'Escolha o Instagram na lista. A imagem está em 4:5 e a legenda já está copiada.'
          : 'Imagem 4:5 salva e legenda copiada. Publique no Instagram.',
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setNote('');
        return;
      }
      setNote('Não deu para preparar o Instagram. Use o PNG e cole a legenda.');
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
            <p className="share-sheet-lead">Mande a imagem do pergaminho com a legenda do Top 5.</p>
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
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void shareWhatsApp()}>
                WhatsApp
              </button>
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void shareInstagram()}>
                Instagram
              </button>
              <button type="button" className="ghost-btn" disabled={busy} onClick={() => void shareTelegram()}>
                Telegram
              </button>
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
