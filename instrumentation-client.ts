import { tangkapAtribusiHalamanIni } from './app/lib/atribusiKlien';

// Di sini, bukan di komponen root layout: berkas ini jalan sekali per pemuatan
// penuh, sebelum hidrasi, dan klik iklan selalu berupa pemuatan penuh. Komponen
// akan menunggu hidrasi dan ikut dirender ulang di setiap navigasi. Sinkron dan
// ringan, karena Next memperingatkan inisialisasi yang lebih lama dari 16 ms.
tangkapAtribusiHalamanIni();
