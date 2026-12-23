import Image from 'next/image';

interface KetupatGantungProps {
  src: string;
  /** Lebar gambar, nilai CSS. Badan ketupatnya sendiri sekitar 56% dari ini. */
  lebar: string;
  /** Sejauh apa gambar ditarik ke atas tepi wadah, dalam kelipatan `lebar`: makin besar, makin pendek talinya. */
  naik: number;
  sizes: string;
  kiri?: string;
  jeda?: string;
  kelas?: string;
  priority?: boolean;
}

/** Ketupat bertali yang tergantung dari tepi atas wadahnya, berayun sebentar lalu diam. */
export default function KetupatGantung({ src, lebar, naik, sizes, kiri, jeda, kelas = '', priority }: KetupatGantungProps) {
  return (
    <div
      className="ketupat-ayun absolute"
      style={{
        width: lebar,
        left: kiri,
        top: `calc(${lebar} * ${-naik})`,
        // Titik ayunnya tepi atas wadah, tempat talinya terlihat terikat.
        transformOrigin: `50% calc(${lebar} * ${naik})`,
        animationDelay: jeda,
      }}
    >
      <Image src={src} alt="" width={900} height={1800} sizes={sizes} className={`w-full h-auto ${kelas}`} priority={priority} />
    </div>
  );
}
