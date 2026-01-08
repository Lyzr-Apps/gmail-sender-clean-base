/**
 * Gmail Mail Sender Application
 *
 * A complete email composition and sending interface with:
 * - Compose tab for creating emails
 * - Sent History tab for viewing sent emails
 * - Gmail connection status
 * - Real-time validation
 * - Inline error/success messages
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Mail,
  Send,
  Loader2,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  Clock,
  User,
  AlertCircle,
  Inbox
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// =============================================================================
// Types
// =============================================================================

interface SentEmail {
  id: string
  recipient: string
  cc?: string
  bcc?: string
  subject: string
  body: string
  status: 'sent' | 'failed'
  timestamp: string
  preview: string
  errorMessage?: string
}

interface EmailFormData {
  recipient: string
  cc: string
  bcc: string
  subject: string
  body: string
}

// =============================================================================
// Configuration
// =============================================================================

// Agent ID from workflow.json (placeholder - will be replaced with actual ID)
const AGENT_ID = import.meta.env.VITE_AGENT_ID || 'gmail-sender-agent'

// Local storage key
const STORAGE_KEY = 'gmail_sender_draft'
const SENT_EMAILS_KEY = 'gmail_sent_emails'

// Sample data for visualization
const SAMPLE_EMAILS: SentEmail[] = [
  {
    id: '1',
    recipient: 'john@example.com',
    subject: 'Meeting Follow-up',
    body: 'Hi John, Thanks for the productive meeting today. Let me know if you have any questions about the project timeline we discussed.',
    status: 'sent',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    preview: 'Hi John, Thanks for the productive meeting today. Let me know if you have any questions about...'
  },
  {
    id: '2',
    recipient: 'sarah@company.com',
    cc: 'team@company.com',
    subject: 'Project Update',
    body: 'Hi Sarah, I wanted to share a quick update on the current project status. We are on track to meet the deadline.',
    status: 'sent',
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    preview: 'Hi Sarah, I wanted to share a quick update on the current project status. We are on track to...'
  },
  {
    id: '3',
    recipient: 'team@startup.io',
    subject: 'Weekly Report',
    body: 'Hello team, Here is the weekly progress report for your review. Please let me know if you need any clarifications.',
    status: 'sent',
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    preview: 'Hello team, Here is the weekly progress report for your review. Please let me know if you...'
  }
]

// =============================================================================
// Helper Functions
// =============================================================================

function validateEmail(email: string): boolean {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return regex.test(email)
}

function validateEmails(emails: string): { valid: boolean; message?: string } {
  if (!emails.trim()) {
    return { valid: false, message: 'Email is required' }
  }

  const emailList = emails.split(',').map(e => e.trim()).filter(e => e)
  const invalidEmails = emailList.filter(e => !validateEmail(e))

  if (invalidEmails.length > 0) {
    return { valid: false, message: `Invalid email(s): ${invalidEmails.join(', ')}` }
  }

  return { valid: true }
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 60) {
    return `${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`
  } else if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`
  } else if (diffDays < 7) {
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`
  } else {
    return date.toLocaleDateString()
  }
}

function truncatePreview(text: string, maxLength: number = 100): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

// =============================================================================
// Header Component
// =============================================================================

function AppHeader() {
  const [gmailConnected] = useState(true) // Agent handles OAuth automatically

  return (
    <header className="border-b bg-white">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600">
              <Mail className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Gmail Sender</h1>
              <p className="text-xs text-gray-500">Professional Email Composition</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {gmailConnected ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-50 border border-green-200">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium text-green-700">Gmail Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-200">
                <XCircle className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-600">Disconnected</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

// =============================================================================
// Compose Tab Component
// =============================================================================

function ComposeTab() {
  const [formData, setFormData] = useState<EmailFormData>({
    recipient: '',
    cc: '',
    bcc: '',
    subject: '',
    body: ''
  })
  const [showCc, setShowCc] = useState(false)
  const [showBcc, setShowBcc] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof EmailFormData, string>>>({})
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [agentResponse, setAgentResponse] = useState<NormalizedAgentResponse | null>(null)

  // Load draft from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      try {
        const draft = JSON.parse(saved)
        setFormData(draft)
      } catch (e) {
        console.error('Failed to load draft:', e)
      }
    }
  }, [])

  // Auto-save draft to localStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.recipient || formData.subject || formData.body) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(formData))
      }
    }, 1000)
    return () => clearTimeout(timer)
  }, [formData])

  const handleChange = (field: keyof EmailFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
    // Clear messages
    setSuccessMessage('')
    setErrorMessage('')
  }

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof EmailFormData, string>> = {}

    // Validate recipient
    const recipientValidation = validateEmails(formData.recipient)
    if (!recipientValidation.valid) {
      newErrors.recipient = recipientValidation.message
    }

    // Validate CC if provided
    if (formData.cc) {
      const ccValidation = validateEmails(formData.cc)
      if (!ccValidation.valid) {
        newErrors.cc = ccValidation.message
      }
    }

    // Validate BCC if provided
    if (formData.bcc) {
      const bccValidation = validateEmails(formData.bcc)
      if (!bccValidation.valid) {
        newErrors.bcc = bccValidation.message
      }
    }

    // Validate subject
    if (!formData.subject.trim()) {
      newErrors.subject = 'Subject is required'
    } else if (formData.subject.length > 150) {
      newErrors.subject = 'Subject must be 150 characters or less'
    }

    // Validate body
    if (!formData.body.trim()) {
      newErrors.body = 'Message body is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSend = async () => {
    if (!validateForm()) {
      setErrorMessage('Please fix the errors before sending')
      return
    }

    setLoading(true)
    setSuccessMessage('')
    setErrorMessage('')
    setAgentResponse(null)

    try {
      // Build message for agent
      let message = `Send email to ${formData.recipient}`
      if (formData.cc) {
        message += ` with CC to ${formData.cc}`
      }
      if (formData.bcc) {
        message += ` with BCC to ${formData.bcc}`
      }
      message += ` with subject "${formData.subject}" and body: ${formData.body}`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success) {
        setAgentResponse(result.response)

        if (result.response.status === 'success') {
          setSuccessMessage('Email sent successfully!')

          // Save to sent emails
          const newEmail: SentEmail = {
            id: Date.now().toString(),
            recipient: formData.recipient,
            cc: formData.cc || undefined,
            bcc: formData.bcc || undefined,
            subject: formData.subject,
            body: formData.body,
            status: 'sent',
            timestamp: new Date().toISOString(),
            preview: truncatePreview(formData.body)
          }

          const sentEmails = JSON.parse(localStorage.getItem(SENT_EMAILS_KEY) || '[]')
          sentEmails.unshift(newEmail)
          localStorage.setItem(SENT_EMAILS_KEY, JSON.stringify(sentEmails))

          // Clear form after successful send
          setTimeout(() => {
            handleClear()
          }, 2000)
        } else {
          setErrorMessage(result.response.message || 'Failed to send email')
        }
      } else {
        setErrorMessage(result.error || 'Failed to send email')
      }
    } catch (error) {
      setErrorMessage('Network error. Please try again.')
      console.error('Send error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    setFormData({
      recipient: '',
      cc: '',
      bcc: '',
      subject: '',
      body: ''
    })
    setErrors({})
    setSuccessMessage('')
    setErrorMessage('')
    setAgentResponse(null)
    setShowCc(false)
    setShowBcc(false)
    localStorage.removeItem(STORAGE_KEY)
  }

  const subjectCharsRemaining = 150 - formData.subject.length

  return (
    <div className="max-w-3xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Compose Email</CardTitle>
          <CardDescription>Create and send emails through your Gmail account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Recipient Field */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="recipient" className="text-gray-900">To</Label>
              <div className="flex gap-2">
                {!showCc && (
                  <button
                    type="button"
                    onClick={() => setShowCc(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Add Cc
                  </button>
                )}
                {!showBcc && (
                  <button
                    type="button"
                    onClick={() => setShowBcc(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Add Bcc
                  </button>
                )}
              </div>
            </div>
            <Input
              id="recipient"
              type="text"
              placeholder="recipient@example.com, another@example.com"
              value={formData.recipient}
              onChange={(e) => handleChange('recipient', e.target.value)}
              className={errors.recipient ? 'border-red-500' : ''}
            />
            {errors.recipient && (
              <p className="text-sm text-red-600">{errors.recipient}</p>
            )}
          </div>

          {/* CC Field */}
          {showCc && (
            <div className="space-y-2">
              <Label htmlFor="cc" className="text-gray-900">Cc</Label>
              <Input
                id="cc"
                type="text"
                placeholder="cc@example.com"
                value={formData.cc}
                onChange={(e) => handleChange('cc', e.target.value)}
                className={errors.cc ? 'border-red-500' : ''}
              />
              {errors.cc && (
                <p className="text-sm text-red-600">{errors.cc}</p>
              )}
            </div>
          )}

          {/* BCC Field */}
          {showBcc && (
            <div className="space-y-2">
              <Label htmlFor="bcc" className="text-gray-900">Bcc</Label>
              <Input
                id="bcc"
                type="text"
                placeholder="bcc@example.com"
                value={formData.bcc}
                onChange={(e) => handleChange('bcc', e.target.value)}
                className={errors.bcc ? 'border-red-500' : ''}
              />
              {errors.bcc && (
                <p className="text-sm text-red-600">{errors.bcc}</p>
              )}
            </div>
          )}

          <Separator />

          {/* Subject Field */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="subject" className="text-gray-900">Subject</Label>
              <span className={`text-xs ${subjectCharsRemaining < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                {subjectCharsRemaining} characters remaining
              </span>
            </div>
            <Input
              id="subject"
              type="text"
              placeholder="Enter subject"
              value={formData.subject}
              onChange={(e) => handleChange('subject', e.target.value)}
              maxLength={150}
              className={errors.subject ? 'border-red-500' : ''}
            />
            {errors.subject && (
              <p className="text-sm text-red-600">{errors.subject}</p>
            )}
          </div>

          {/* Message Body */}
          <div className="space-y-2">
            <Label htmlFor="body" className="text-gray-900">Message</Label>
            <Textarea
              id="body"
              placeholder="Compose your message..."
              value={formData.body}
              onChange={(e) => handleChange('body', e.target.value)}
              className={`min-h-[200px] resize-y ${errors.body ? 'border-red-500' : ''}`}
            />
            {errors.body && (
              <p className="text-sm text-red-600">{errors.body}</p>
            )}
          </div>

          {/* Success Message */}
          {successMessage && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                {successMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* Error Message */}
          {errorMessage && (
            <Alert className="border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* Agent Response Debug (optional - can be removed in production) */}
          {agentResponse && (
            <Collapsible>
              <CollapsibleTrigger className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700">
                <span>View Agent Response</span>
                <ChevronDown className="h-3 w-3" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="mt-2 text-xs bg-gray-100 p-3 rounded overflow-auto max-h-40">
                  {JSON.stringify(agentResponse, null, 2)}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleSend}
              disabled={loading}
              className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send Email
                </>
              )}
            </Button>
            <Button
              onClick={handleClear}
              disabled={loading}
              variant="ghost"
              className="text-gray-600 hover:text-gray-900"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// =============================================================================
// Email Card Component
// =============================================================================

function EmailCard({ email }: { email: SentEmail }) {
  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <User className="h-4 w-4 text-gray-400 flex-shrink-0" />
              <span className="text-sm font-medium text-gray-900 truncate">
                {email.recipient}
              </span>
              {email.status === 'sent' ? (
                <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">
                  Sent
                </Badge>
              ) : (
                <Badge variant="destructive">Failed</Badge>
              )}
            </div>

            {(email.cc || email.bcc) && (
              <div className="text-xs text-gray-500 mb-1">
                {email.cc && <span>Cc: {email.cc}</span>}
                {email.cc && email.bcc && <span className="mx-1">|</span>}
                {email.bcc && <span>Bcc: {email.bcc}</span>}
              </div>
            )}

            <h3 className="font-semibold text-gray-900 mb-1 truncate">
              {email.subject}
            </h3>

            <p className="text-sm text-gray-600 line-clamp-2 mb-2">
              {email.preview}
            </p>

            <div className="flex items-center gap-1 text-xs text-gray-500">
              <Clock className="h-3 w-3" />
              <span>{formatTimestamp(email.timestamp)}</span>
            </div>

            {email.errorMessage && (
              <p className="text-xs text-red-600 mt-2">
                Error: {email.errorMessage}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Sent History Tab Component
// =============================================================================

function SentHistoryTab() {
  const [sentEmails, setSentEmails] = useState<SentEmail[]>([])
  const [searchQuery, setSearchQuery] = useState('')

  // Load sent emails from localStorage
  useEffect(() => {
    const loadSentEmails = () => {
      try {
        const saved = localStorage.getItem(SENT_EMAILS_KEY)
        if (saved) {
          const emails = JSON.parse(saved)
          setSentEmails(emails)
        } else {
          // Initialize with sample data if no emails exist
          setSentEmails(SAMPLE_EMAILS)
          localStorage.setItem(SENT_EMAILS_KEY, JSON.stringify(SAMPLE_EMAILS))
        }
      } catch (e) {
        console.error('Failed to load sent emails:', e)
        setSentEmails(SAMPLE_EMAILS)
      }
    }

    loadSentEmails()

    // Listen for storage changes (from compose tab)
    const handleStorageChange = () => {
      loadSentEmails()
    }
    window.addEventListener('storage', handleStorageChange)

    // Also check every 2 seconds for local updates
    const interval = setInterval(loadSentEmails, 2000)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
      clearInterval(interval)
    }
  }, [])

  // Filter emails based on search query
  const filteredEmails = sentEmails.filter(email => {
    const query = searchQuery.toLowerCase()
    return (
      email.recipient.toLowerCase().includes(query) ||
      email.subject.toLowerCase().includes(query) ||
      email.body.toLowerCase().includes(query) ||
      (email.cc && email.cc.toLowerCase().includes(query)) ||
      (email.bcc && email.bcc.toLowerCase().includes(query))
    )
  })

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search by recipient or subject..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {filteredEmails.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
                <Inbox className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {searchQuery ? 'No emails found' : 'No sent emails yet'}
              </h3>
              <p className="text-gray-600 max-w-md mx-auto">
                {searchQuery
                  ? 'Try adjusting your search criteria'
                  : 'Emails you send will appear here for easy tracking and reference'}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <ScrollArea className="h-[600px]">
          <div className="space-y-3">
            {filteredEmails.map(email => (
              <EmailCard key={email.id} email={email} />
            ))}
          </div>
        </ScrollArea>
      )}

      {!searchQuery && sentEmails.length > 0 && (
        <div className="mt-4 text-center text-sm text-gray-500">
          Showing {sentEmails.length} {sentEmails.length === 1 ? 'email' : 'emails'}
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Main App Component
// =============================================================================

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <AppHeader />

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="compose" className="w-full">
          <div className="flex justify-center mb-8">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="compose" className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Compose
              </TabsTrigger>
              <TabsTrigger value="history" className="flex items-center gap-2">
                <Inbox className="h-4 w-4" />
                Sent History
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="compose">
            <ComposeTab />
          </TabsContent>

          <TabsContent value="history">
            <SentHistoryTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
