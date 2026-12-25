'use client'

import { Button } from '@/components/ui/button'
import { RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'

export function Counter() {
  const [count, setCount] = useState(0)

  return (
    <div className='mt-8 flex items-center gap-3'>
      <Button onClick={() => setCount(count + 1)}>
        Count is {count} <Sparkles className='size-4' />
      </Button>
      {count > 0 && (
        <Button variant='outline' onClick={() => setCount(0)}>
          Reset <RotateCcw className='size-4' />
        </Button>
      )}
    </div>
  )
}
