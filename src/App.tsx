import { useEffect, useState } from 'react'
import { Gallery } from './components/Gallery'
import { Intro, type Phase } from './components/Intro'
import './styles.css'

export default function App() {
  const [phase, setPhase] = useState<Phase>('outside')

  // Keep the page from scrolling while the intro covers the gallery.
  useEffect(() => {
    if (phase === 'inside') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [phase])

  return (
    <>
      <Gallery />
      {phase !== 'inside' && <Intro phase={phase} onEnter={() => setPhase('entering')} onDone={() => setPhase('inside')} />}
    </>
  )
}
