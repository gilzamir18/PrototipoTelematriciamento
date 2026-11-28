import { BellIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** Sino de notificações. Ainda sem notificações: elas chegam no ticket de Notificações. */
export function Sino() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notificações: nenhuma nova">
          <BellIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Notificações" className="w-72 text-sm">
        <p>Nenhuma notificação por enquanto.</p>
      </PopoverContent>
    </Popover>
  )
}
