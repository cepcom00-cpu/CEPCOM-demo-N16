import { useRef, useState } from 'react';
import { FolderArchive, ImagePlus, Trash2, X, ZoomIn } from 'lucide-react';
import { TEXTS } from '../i18n.ts';
import type { ArchivePhoto, Lang } from '../types.ts';
import {
  compressImageFile,
  deleteArchivePhoto,
  MAX_ARCHIVE_PHOTOS,
  saveArchivePhoto,
} from '../utils/archiveDb.ts';

interface ArchivePageProps {
  lang: Lang;
  photos: ArchivePhoto[];
  maxPhotos?: number;
  onPhotosChange: (next: ArchivePhoto[]) => void;
}

const ARCHIVE_CATEGORIES = [
  { id: 'certificate', ka: 'სერტიფიკატი', en: 'Certificate' },
  { id: 'diploma', ka: 'დიპლომი / ჯილდო', en: 'Diploma / Award' },
  { id: 'project', ka: 'პროექტის მტკიცებულება', en: 'Project Evidence' },
  { id: 'volunteering', ka: 'მოხალისეობა', en: 'Volunteering' },
  { id: 'other', ka: 'სხვა', en: 'Other' },
];

export function ArchivePage({ lang, photos, maxPhotos, onPhotosChange }: ArchivePageProps) {
  const t = TEXTS[lang];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const archiveLimit = maxPhotos ?? MAX_ARCHIVE_PHOTOS;

  const [selectedCategory, setSelectedCategory] = useState('certificate');
  const [dateEarned, setDateEarned] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTitle, setCustomTitle] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<ArchivePhoto | null>(null);

  const remainingSlots = Math.max(0, archiveLimit - photos.length);
  const progressPct = Math.min(100, Math.round((photos.length / Math.max(1, archiveLimit)) * 100));

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    if (photos.length >= archiveLimit) {
      setErrorMsg(
        lang === 'ka'
          ? `არქივის ლიმიტი (${archiveLimit} ფოტო) შევსებულია.`
          : `Archive limit (${archiveLimit} photos) reached.`
      );
      return;
    }

    const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setErrorMsg(
        lang === 'ka'
          ? 'გთხოვ აირჩიო მხოლოდ სურათის ფაილები (JPG, PNG, WEBP).'
          : 'Please select image files only (JPG, PNG, WEBP).'
      );
      return;
    }

    const allowedCount = Math.min(imageFiles.length, remainingSlots);
    if (imageFiles.length > remainingSlots) {
      setErrorMsg(
        lang === 'ka'
          ? `დარჩენილია მხოლოდ ${remainingSlots} სლოტი (მაქს. ${archiveLimit} ფოტო). აიტვირთა პირველი ${allowedCount}.`
          : `Only ${remainingSlots} slots remaining (max ${archiveLimit} photos). Uploaded the first ${allowedCount}.`
      );
    }

    setIsUploading(true);
    try {
      const newlySaved: ArchivePhoto[] = [];
      for (let i = 0; i < allowedCount; i += 1) {
        const file = imageFiles[i];
        const dataUrl = await compressImageFile(file);
        const fallbackTitle = file.name.replace(/\.[^.]+$/, '');
        const item: ArchivePhoto = {
          id: `arch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          title:
            allowedCount === 1 && customTitle.trim()
              ? customTitle.trim()
              : fallbackTitle || (lang === 'ka' ? 'სერტიფიკატი' : 'Certificate'),
          category: selectedCategory,
          dateEarned,
          notes: customNotes.trim(),
          dataUrl,
          createdAt: Date.now() + i,
        };
        await saveArchivePhoto(item);
        newlySaved.push(item);
      }

      onPhotosChange([...newlySaved.reverse(), ...photos]);
      setCustomTitle('');
      setCustomNotes('');
    } catch {
      setErrorMsg(
        lang === 'ka' ? 'სურათის შენახვა ვერ მოხერხდა.' : 'Failed to save image to archive.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteArchivePhoto(id);
    onPhotosChange(photos.filter((p) => p.id !== id));
    if (previewPhoto?.id === id) setPreviewPhoto(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header + 50-Photo Quota Meter */}
      <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.archivePageTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{t.archivePageDesc}</p>
        </div>

        <div className="w-full max-w-xs rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>{lang === 'ka' ? 'არქივის მოცულობა' : 'Archive Capacity'}</span>
            <span className="font-mono text-sky-700 tabular-nums">
              {photos.length} / {archiveLimit}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
            <div
              className={`h-full transition-all ${
                progressPct >= 90 ? 'bg-pink-500' : 'bg-sky-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Upload Form & Dropzone */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'ka' ? 'სათაური (არასავალდებულო)' : 'Title (optional)'}
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={
                lang === 'ka' ? 'მაგ. Erasmus+ სერტიფიკატი' : 'e.g. Hackathon 1st Place Certificate'
              }
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'ka' ? 'ტიპი' : 'Category'}
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
            >
              {ARCHIVE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ka' ? c.ka : c.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'ka' ? 'თარიღი' : 'Date Earned'}
            </label>
            <input
              type="date"
              value={dateEarned}
              onChange={(e) => setDateEarned(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3">
          <input
            type="text"
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder={
              lang === 'ka'
                ? 'მოკლე შენიშვნა: რა შედეგი ან უნარი აჩვენა ამ ფოტომ...'
                : 'Short note: what achievement or measurable result does this show...'
            }
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-pink-400 focus:outline-none"
          />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            processFiles(e.dataTransfer.files);
          }}
          className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-pink-400 bg-pink-50/60'
              : 'border-sky-200 bg-sky-50/30 hover:border-sky-300'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-sky-500 border border-sky-200">
            <ImagePlus className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-700">{t.archiveDropHint}</p>
          <button
            type="button"
            disabled={isUploading || photos.length >= archiveLimit}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-pink-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-pink-600 disabled:opacity-50 cursor-pointer"
          >
            <span>
              {isUploading
                ? lang === 'ka'
                  ? 'იტვირთება...'
                  : 'Uploading...'
                : t.archiveUploadBtn}
            </span>
          </button>
        </div>

        {errorMsg && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Archive Photo Grid */}
      {photos.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => {
            const catObj = ARCHIVE_CATEGORIES.find((c) => c.id === photo.category);
            const catLabel = catObj ? (lang === 'ka' ? catObj.ka : catObj.en) : photo.category;
            return (
              <div
                key={photo.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <div className="group relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={photo.dataUrl}
                    alt={photo.title}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(photo)}
                    aria-label="Preview"
                    className="absolute right-3 bottom-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-slate-800 shadow-sm transition-colors hover:bg-white cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-600">{catLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{photo.dateEarned}</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">{photo.title}</h3>
                    {photo.notes && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{photo.notes}</p>
                    )}
                  </div>

                  <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(photo.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{lang === 'ka' ? 'წაშლა' : 'Remove'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center justify-center rounded-3xl border border-sky-200 bg-sky-50/35 px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
            <FolderArchive className="h-7 w-7" />
          </div>
          <p className="mt-4 max-w-md text-sm text-slate-700">{t.archiveEmpty}</p>
        </div>
      )}

      {/* Lightbox Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-3xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{previewPhoto.title}</h3>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {previewPhoto.dateEarned}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={previewPhoto.dataUrl}
              alt={previewPhoto.title}
              className="max-h-[70vh] w-full rounded-2xl object-contain bg-slate-50"
            />
            {previewPhoto.notes && (
              <p className="mt-3 text-sm text-slate-600">{previewPhoto.notes}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
