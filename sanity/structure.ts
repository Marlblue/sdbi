import type {StructureResolver} from 'sanity/structure'

// https://www.sanity.io/docs/structure-builder-cheat-sheet
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Content')
    .items([
      S.documentTypeListItem('article')
        .title('Artikel')
        .child(
          S.documentTypeList('article')
            .title('Artikel')
            // Urutan bawaan Studio "terakhir diedit", yang setelah migrasi massal terlihat
            // acak. Diurutkan dengan tanggal artikel seperti daftar blog di situs;
            // `_createdAt` memecah seri sama seperti ARTICLE_ORDER di app/lib/articles.ts.
            .defaultOrdering([
              {field: 'date', direction: 'desc'},
              {field: '_createdAt', direction: 'desc'},
            ])
        ),
      ...S.documentTypeListItems().filter((item) => item.getId() !== 'article'),
    ])
