'use client'

// A manual override for the post-survey's start time: an in-person signal at the end of the
// event (not a timer). Shown only while the survey is active and the post window hasn't
// opened yet. Emails the post-survey invite immediately to everyone who hasn't answered it
// yet; the later reminders (Send tab) are rebased on this real opening moment.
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
        const outcome = await openPostSurveyNow(surveyId)
        if (!outcome.ok) { toast.error(outcome.error); return }
        const { result } = outcome
        toast.success('The post-survey is open', {
          description: `${result.sent} invite${result.sent === 1 ? '' : 's'} sent${result.failed ? `, ${result.failed} failed` : ''}`
            + (result.reason ? ` · ${result.reason}` : ''),
        })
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
              their personal links or the QR code. Everyone who hasn&apos;t answered it yet gets the post-survey
              invite email right away, instead of waiting for its scheduled time.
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
