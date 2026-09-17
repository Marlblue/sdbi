import { useState } from 'react'
import { Button, Stack, TextArea } from '@sanity/ui'
import { insert, setIfMissing, type ArrayOfPrimitivesInputProps } from 'sanity'
import { pecahDaftar } from '../lib/tempelDraf'

// Input tag bawaan hanya menerima satu item per Enter; tempelan "a, b, c" dari
// draf malah tersimpan sebagai satu tag panjang. Kotak ini memecahnya dulu.
export function TempelDaftarInput(props: ArrayOfPrimitivesInputProps) {
  const { value, onChange, renderDefault } = props
  const [teks, setTeks] = useState('')

  function tambahkan() {
    const baru = pecahDaftar(teks, (value ?? []).map(String))
    // setIfMissing dulu: artikel baru belum punya array sama sekali, dan insert
    // ke field yang belum ada akan gagal.
    if (baru.length > 0) onChange([setIfMissing([]), insert(baru, 'after', [-1])])
    setTeks('')
  }

  return (
    <Stack gap={2}>
      {renderDefault(props)}
      <TextArea
        rows={2}
        value={teks}
        onChange={(e) => setTeks(e.currentTarget.value)}
        placeholder="Tempel beberapa sekaligus, pisahkan dengan koma atau baris baru"
      />
      <Button text="Tambahkan" mode="ghost" onClick={tambahkan} disabled={!teks.trim()} />
    </Stack>
  )
}
