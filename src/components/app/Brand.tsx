const SANAD_LOGO_SRC = "/logo-sanad.png";
const CHURCH_LOGO_SRC = "/church-logo.png";
const DIOCESE_LOGO_SRC = "/diocese-logo.png";

export function Brand({ compact = false }: { compact?: boolean }) {
  const hideOnError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.style.display = "none";
  };

  return (
    <div
      className={
        compact
          ? "mb-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border/80 pb-4 sm:gap-3"
          : "flex flex-col items-center gap-4 text-center"
      }
    >
      <img
        src={SANAD_LOGO_SRC}
        alt="شعار سند — مطرانية شبين القناطر وتوابعها وكنيسة العذراء والملاك ميخائيل"
        onError={hideOnError}
        className={
          compact
            ? "border-cyan-glow size-12 shrink-0 rounded-xl object-cover sm:size-16"
            : "border-cyan-glow shadow-glow size-48 rounded-2xl object-cover sm:size-64"
        }
      />
      <div className={compact ? "min-w-0 flex-1" : undefined}>
        <p
          className={
            compact
              ? "bg-gradient-to-l from-white via-sky-100 to-accent bg-clip-text font-display text-lg font-black text-transparent sm:text-xl"
              : "bg-gradient-to-l from-white via-sky-100 to-accent bg-clip-text font-display text-4xl font-black text-transparent"
          }
        >
          سند
        </p>
        {!compact && (
          <p className="mt-2 text-sm text-muted-foreground">
            مطرانية شبين القناطر وتوابعها
            <br />
            كنيسة السيدة العذراء والملاك ميخائيل
            <br />
            متابعة وحضور • إعدادي وثانوي
          </p>
        )}
        <p className="mt-2 break-words font-display text-sm font-semibold text-accent">
          اذْكُرْ خَالِقَكَ فِي أَيَّامِ شَبَابِكَ
        </p>
      </div>
      <div
        className={
          compact
            ? "flex items-center justify-end gap-1.5 sm:gap-2"
            : "order-first flex items-center justify-center gap-6"
        }
      >
        <img
          src={CHURCH_LOGO_SRC}
          alt="شعار كنيسة السيدة العذراء والملاك ميخائيل"
          title="كنيسة السيدة العذراء والملاك ميخائيل"
          onError={hideOnError}
          className={
            compact
              ? "size-10 shrink-0 rounded-full bg-secondary/50 p-0.5 object-contain ring-1 ring-primary/25 sm:size-12"
              : "size-20 rounded-full bg-secondary/40 p-1 object-contain ring-1 ring-primary/30 shadow-cyan-sm"
          }
        />
        <img
          src={DIOCESE_LOGO_SRC}
          alt="شعار مطرانية شبين القناطر وتوابعها"
          title="مطرانية شبين القناطر وتوابعها"
          onError={hideOnError}
          className={
            compact
              ? "size-10 shrink-0 rounded-full bg-secondary/50 p-0.5 object-contain ring-1 ring-primary/25 sm:size-12"
              : "size-20 rounded-full bg-secondary/40 p-1 object-contain ring-1 ring-primary/30 shadow-cyan-sm"
          }
        />
      </div>
    </div>
  );
}
