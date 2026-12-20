const glyph = 'M23 18H57V80L76 61L138 142H96L57 93V142H23Z M98 18H138L91 69L71 44Z'

const svgDownload = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><title>KURO</title><path d="${glyph}" fill="#000"/></svg>`,
)}`

function Mark({ className, tile = false }: { className: string; tile?: boolean }) {
  return (
    <svg viewBox="0 0 160 160" fill="none" aria-hidden="true" className={className}>
      {tile && <rect width="160" height="160" rx="34" fill="black" />}
      <path
        fill={tile ? 'white' : 'currentColor'}
        d={glyph}
        transform={tile ? 'translate(31 32) scale(.61)' : undefined}
      />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const applications = [
  { number: '01', label: 'Positive', detail: 'BLACK ON WHITE', surface: 'bg-white text-black' },
  { number: '02', label: 'Reverse', detail: 'WHITE ON BLACK', surface: 'bg-black text-white' },
  { number: '03', label: 'App icon', detail: 'ROUNDED SQUARE', surface: 'bg-[#ededea] text-black', tile: true },
]

const annotation = 'font-mono text-xs tracking-[.12em] uppercase'

export default function App() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-black">
      <header className="border-b border-[#d9d9d5]">
        <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-4 px-5 sm:px-10 lg:px-14">
          <div className="flex items-center gap-2.5" aria-label="KURO">
            <Mark className="size-7" />
            <span aria-hidden="true" className="text-[17px] font-extrabold tracking-[.18em]">KURO</span>
          </div>
          <a
            href={svgDownload}
            download="kuro-mark.svg"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-[3px] bg-black px-4 text-sm font-semibold text-white transition-colors hover:bg-[#343434]"
          >
            <DownloadIcon />
            Download SVG
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-5 pt-10 pb-8 sm:px-10 sm:pt-12 lg:px-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className={`${annotation} mb-2.5 text-[#50504c]`}>Visual identity / 01</p>
            <h1 className="text-[clamp(2.9rem,7vw,5.25rem)] leading-[.92] font-extrabold tracking-[-.075em]">The KURO mark</h1>
          </div>
          <p className="max-w-[260px] text-sm leading-relaxed text-[#50504c]">
            A custom-cut K, drawn in black and white.
          </p>
        </div>

        <figure className="relative grid min-h-[330px] place-items-center border border-[#d9d9d5] bg-white px-6 py-12 sm:min-h-[412px]">
          <figcaption className={`${annotation} absolute top-4 left-4 text-[#50504c] sm:top-6 sm:left-6`}>
            Primary mark
          </figcaption>
          <span className={`${annotation} absolute right-4 bottom-4 text-[#50504c] sm:right-6 sm:bottom-6`} aria-hidden="true">
            K / 01
          </span>
          <div className="grid justify-items-center gap-1" role="img" aria-label="KURO logo: a geometric K with a separated upper stroke above the KURO wordmark">
            <Mark className="w-[clamp(174px,23vw,252px)]" />
            <span aria-hidden="true" className="pl-[.42em] text-lg font-extrabold tracking-[.42em] sm:text-xl">KURO</span>
          </div>
        </figure>

        <section aria-labelledby="applications" className="mt-8 sm:mt-9">
          <h2 id="applications" className={`${annotation} mb-3.5 text-[#50504c]`}>02 / Applications</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {applications.map(({ number, label, detail, surface, tile }) => (
              <figure key={number} className="min-w-0 border border-[#d9d9d5] bg-white">
                <div className={`grid h-32 place-items-center sm:h-36 ${surface}`}>
                  <Mark className={tile ? 'size-[76px]' : 'size-[80px]'} tile={tile} />
                </div>
                <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-[#d9d9d5] px-4 py-3.5">
                  <span className="text-sm font-bold">{label}</span>
                  <span className={`${annotation} text-[#50504c]`}>{detail}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
