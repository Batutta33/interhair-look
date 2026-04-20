import { useRef, useState, useCallback, DragEvent } from 'react';
import { api } from '@/lib/api';

interface ImageEntry {
  id: string;
  url: string;
  uploading?: boolean;
  error?: string;
  isLocal?: boolean;
}

interface ImageManagerProps {
  images: string[];
  onChange: (urls: string[]) => void;
}

export default function ImageManager({ images, onChange }: ImageManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [entries, setEntries]       = useState<ImageEntry[]>(() =>
    images.map(url => ({ id: crypto.randomUUID(), url }))
  );
  const [urlInput, setUrlInput]     = useState('');
  const [draggingOver, setDraggingOver] = useState(false);
  const [draggedId, setDraggedId]   = useState<string | null>(null);
  const [urlError, setUrlError]     = useState('');

  const emitChange = useCallback((list: ImageEntry[]) => {
    onChange(list.filter(e => !e.uploading && !e.error).map(e => e.url));
  }, [onChange]);

  const addEntries = useCallback((newEntries: ImageEntry[]) => {
    setEntries(prev => {
      const updated = [...prev, ...newEntries];
      emitChange(updated);
      return updated;
    });
  }, [emitChange]);

  const updateEntry = useCallback((id: string, patch: Partial<ImageEntry>) => {
    setEntries(prev => {
      const updated = prev.map(e => e.id === id ? { ...e, ...patch } : e);
      emitChange(updated);
      return updated;
    });
  }, [emitChange]);

  const removeEntry = useCallback((id: string) => {
    setEntries(prev => {
      const updated = prev.filter(e => e.id !== id);
      emitChange(updated);
      return updated;
    });
  }, [emitChange]);

  const uploadFile = useCallback(async (file: File) => {
    const id     = crypto.randomUUID();
    const tempUrl = URL.createObjectURL(file);
    setEntries(prev => [...prev, { id, url: tempUrl, uploading: true, isLocal: true }]);
    try {
      const result = await api.admin.uploadImage(file);
      URL.revokeObjectURL(tempUrl);
      updateEntry(id, { url: result.url, uploading: false, isLocal: false });
    } catch (err) {
      URL.revokeObjectURL(tempUrl);
      updateEntry(id, { uploading: false, error: err instanceof Error ? err.message : 'Falha no upload' });
    }
  }, [updateEntry]);

  const handleFiles = useCallback((files: FileList | File[]) => {
    const imgs = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    imgs.forEach(uploadFile);
  }, [uploadFile]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingOver(false);
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  };

  const handleAddUrl = () => {
    const url = urlInput.trim();
    setUrlError('');
    if (!url) return;
    try { new URL(url); } catch {
      setUrlError('URL inválida. Inclua http:// ou https://');
      return;
    }
    addEntries([{ id: crypto.randomUUID(), url }]);
    setUrlInput('');
  };

  const handleDropOnThumb = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    setEntries(prev => {
      const from = prev.findIndex(e => e.id === draggedId);
      const to   = prev.findIndex(e => e.id === targetId);
      if (from === -1 || to === -1) return prev;
      const updated = [...prev];
      const [item] = updated.splice(from, 1);
      updated.splice(to, 0, item);
      emitChange(updated);
      return updated;
    });
  };

  const isEmpty = entries.length === 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-foreground">Imagens do Produto</label>
        {!isEmpty && (
          <span className="text-xs text-muted-foreground">
            {entries.filter(e => !e.uploading && !e.error).length} imagem(ns) · arraste para reordenar
          </span>
        )}
      </div>

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={e => { e.preventDefault(); setDraggingOver(true); }}
        onDragLeave={() => setDraggingOver(false)}
        onClick={() => isEmpty && fileInputRef.current?.click()}
        className={[
          'rounded-xl border-2 border-dashed transition-all duration-200',
          isEmpty ? 'p-7 cursor-pointer' : 'p-3',
          draggingOver
            ? 'border-primary bg-primary/5'
            : 'border-border bg-background',
        ].join(' ')}
      >
        {isEmpty ? (
          <div className="text-center pointer-events-none">
            <div className="text-4xl mb-2">🖼️</div>
            <p className="text-sm font-semibold text-foreground mb-1">Arraste imagens aqui</p>
            <p className="text-xs text-muted-foreground mb-4">ou clique para buscar no seu PC</p>
            <span className="inline-block text-xs font-semibold px-4 py-1.5 rounded-md bg-gradient-to-r from-primary to-[#e8c547] text-white shadow-sm">
              📁 Buscar no PC
            </span>
            <p className="text-xs text-muted-foreground mt-3">
              JPEG, PNG, WebP ou GIF · máx. 5 MB
            </p>
          </div>
        ) : (
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))' }}>
            {entries.map(entry => (
              <div
                key={entry.id}
                draggable={!entry.uploading}
                onDragStart={() => setDraggedId(entry.id)}
                onDragEnd={() => setDraggedId(null)}
                onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                onDrop={e => { e.preventDefault(); e.stopPropagation(); handleDropOnThumb(entry.id); }}
                className={[
                  'relative rounded-lg overflow-hidden border aspect-square bg-muted transition-all duration-150',
                  entry.uploading ? 'cursor-default' : 'cursor-grab',
                  draggedId === entry.id
                    ? 'opacity-50 border-primary'
                    : 'opacity-100 border-border',
                ].join(' ')}
              >
                <img
                  src={entry.url}
                  alt=""
                  className={['w-full h-full object-cover block', entry.uploading ? 'brightness-50' : ''].join(' ')}
                  onError={e => {
                    (e.currentTarget as HTMLImageElement).src =
                      `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><rect width='80' height='80' fill='%23f0f0f0'/><text x='50%' y='50%' text-anchor='middle' dominant-baseline='middle' font-size='24'>📷</text></svg>`;
                  }}
                />

                {entry.uploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <div className="w-7 h-7 rounded-full border-3 border-white/30 border-t-white animate-spin" />
                  </div>
                )}

                {entry.error && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-600/80 p-1">
                    <span className="text-sm">⚠️</span>
                    <span className="text-[9px] text-white text-center leading-tight mt-0.5 line-clamp-2">
                      {entry.error}
                    </span>
                  </div>
                )}

                {!entry.uploading && (
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.id)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 hover:bg-red-600/85 text-white text-[11px] font-bold flex items-center justify-center transition-colors leading-none"
                  >
                    ✕
                  </button>
                )}

                {!entry.uploading && !entry.error && (
                  <div className="absolute bottom-0 inset-x-0 px-1.5 py-1 bg-gradient-to-t from-black/55 text-[9px] text-white/85 truncate">
                    {entry.url.startsWith('/uploads/') ? entry.url.replace('/uploads/', '') : '🔗 URL'}
                  </div>
                )}
              </div>
            ))}

            {/* Add more button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border-2 border-dashed border-border hover:border-primary hover:bg-primary/5 aspect-square flex flex-col items-center justify-center gap-1 text-muted-foreground transition-all duration-150 min-h-[72px]"
            >
              <span className="text-xl font-light">+</span>
              <span className="text-[9px] font-semibold">Adicionar</span>
            </button>
          </div>
        )}
      </div>

      {/* URL input */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm pointer-events-none">🔗</span>
          <input
            type="url"
            value={urlInput}
            onChange={e => { setUrlInput(e.target.value); setUrlError(''); }}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddUrl())}
            placeholder="https://exemplo.com/imagem.jpg"
            className={[
              'w-full pl-8 pr-3 py-2 rounded-lg border text-xs bg-background text-foreground',
              'focus:outline-none focus:ring-2 focus:ring-primary/30',
              urlError ? 'border-destructive' : 'border-input',
            ].join(' ')}
          />
        </div>
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-3 py-2 rounded-lg border border-border hover:border-primary hover:bg-primary/5 text-xs font-semibold text-foreground transition-all whitespace-nowrap"
        >
          + URL
        </button>
      </div>

      {urlError && (
        <p className="text-xs text-destructive -mt-1">{urlError}</p>
      )}

      {!isEmpty && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-primary hover:bg-primary/5 text-xs font-semibold text-foreground transition-all"
          >
            <span>📁</span> Buscar no PC
          </button>
          <span className="text-xs text-muted-foreground">JPEG, PNG, WebP · máx. 5 MB</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={handleFileInput}
      />
    </div>
  );
}
