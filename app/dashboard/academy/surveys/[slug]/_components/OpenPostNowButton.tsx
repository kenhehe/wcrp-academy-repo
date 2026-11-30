'use client'

// A manual override for the post-survey's start time: an in-person signal at the end of the
// event (not a timer). Shown only while the survey is active and the post window hasn't
// opened yet. Doesn't touch the scheduled emails (Send tab) — they keep their original times.
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { openPostSurveyNow } from '../../actions'

export default function OpenPostNowButton({ surveyId }: { surveyId: string }) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function confirm() {
    startTransition(async () => {
      try {
        const result = await openPostSurveyNow(surveyId)
        if (!result.ok) { toast.error(result.error); return }
        toast.success('The post-survey is open')
        setOpen(false)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not open the post-survey')
      }
    })
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Zap data-icon="inline-start" aria-hidden="true" />
        Open post-survey now
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Open the post-survey now?</AlertDialogTitle>
            <AlertDialogDescription>
              People can answer the post-survey from this moment on, ahead of its scheduled opening time, through
              their personal links or the QR code. The scheduled emails on the Send tab keep their original times —
              this doesn&apos;t send anything.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirm} disabled={pending}>{pending ? 'One moment…' : 'Open it now'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
