import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, Mail, Send, XCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth'

interface MailForm {
  host: string
  port: string
  encryption: 'ssl' | 'tls' | 'none'
  username: string
  password: string
  from_address: string
  from_name: string
}

const emptyForm: MailForm = {
  host: '', port: '465', encryption: 'ssl', username: '', password: '', from_address: '', from_name: 'OdontoPacientes',
}

type Notice = { type: 'success' | 'error'; text: string } | null

function errorText(error: any, fallback: string): string {
  const data = error?.response?.data
  const firstFieldError = data?.errors ? Object.values(data.errors).flat()[0] : null
  return [firstFieldError || data?.message || fallback, data?.detail].filter(Boolean).join(' ')
}

export default function SettingsPage() {
  const isAdmin = useAuthStore((state) => state.user?.role === 'admin')
  const queryClient = useQueryClient()
  const [form, setForm] = useState<MailForm>(emptyForm)
  const [testTo, setTestTo] = useState('')
  const [saveNotice, setSaveNotice] = useState<Notice>(null)
  const [testNotice, setTestNotice] = useState<Notice>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['settings', 'mail'],
    queryFn: () => api.settings.getMail(),
    enabled: isAdmin,
  })
  const current = data?.data?.data

  useEffect(() => {
    if (!current) return
    setForm({
      host: current.host ?? '',
      port: String(current.port ?? 465),
      encryption: current.encryption ?? 'ssl',
      username: current.username ?? '',
      password: '',
      from_address: current.from_address ?? '',
      from_name: current.from_name ?? '',
    })
  }, [current])

  const saveMutation = useMutation({
    mutationFn: (values: MailForm) => api.settings.updateMail({ ...values, port: Number(values.port) }),
    onSuccess: (response) => {
      queryClient.setQueryData(['settings', 'mail'], response)
      setSaveNotice({ type: 'success', text: 'Configuración guardada.' })
    },
    onError: (error) => setSaveNotice({ type: 'error', text: errorText(error, 'No se pudo guardar la configuración.') }),
  })

  const testMutation = useMutation({
    mutationFn: (to: string) => api.settings.testMail(to),
    onSuccess: (response) => setTestNotice({ type: 'success', text: response.data.message }),
    onError: (error) => setTestNotice({ type: 'error', text: errorText(error, 'No se pudo enviar el correo de prueba.') }),
  })

  if (!isAdmin) {
    return (
      <div className="text-center py-12">
        <h1 className="text-2xl font-bold text-slate-900">Configuración</h1>
        <p className="text-slate-600 mt-2">Solo los administradores pueden modificar la configuración.</p>
      </div>
    )
  }

  const set = (field: keyof MailForm) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setSaveNotice(null)
    const value = event.target.value
    setForm((previous) => {
      const next = { ...previous, [field]: value } as MailForm
      // Puerto habitual al cambiar el tipo de cifrado.
      if (field === 'encryption') next.port = value === 'ssl' ? '465' : '587'
      return next
    })
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaveNotice(null)
    setTestNotice(null)
    saveMutation.mutate(form)
  }

  const handleTest = (event: React.FormEvent) => {
    event.preventDefault()
    setTestNotice(null)
    testMutation.mutate(testTo)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuración</h1>
        <p className="text-sm text-slate-600 mt-1">Ajustes generales del sistema.</p>
      </div>

      <div className="card">
        <div className="card-header flex items-center gap-3">
          <Mail className="h-5 w-5 text-primary-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Servidor de correo (SMTP)</h2>
            <p className="text-sm text-slate-600">Se usa para enviar los enlaces de recuperación de contraseña.</p>
          </div>
        </div>

        {isLoading ? (
          <div className="card-body flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
        ) : (
          <form onSubmit={handleSubmit} className="card-body space-y-4">
            {current && !current.configured && (
              <p className="rounded-lg bg-yellow-50 border border-yellow-200 px-3 py-2 text-sm text-yellow-800">
                No hay un servidor configurado. Mientras tanto, los correos no se envían.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="host">Servidor</label>
                <input id="host" className="input" value={form.host} onChange={set('host')} required placeholder="smtp.ejemplo.com" />
              </div>
              <div>
                <label className="label" htmlFor="port">Puerto</label>
                <input id="port" className="input" type="number" min={1} max={65535} value={form.port} onChange={set('port')} required />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="encryption">Seguridad</label>
              <select id="encryption" className="input" value={form.encryption} onChange={set('encryption')}>
                <option value="ssl">SSL (puerto 465)</option>
                <option value="tls">STARTTLS (puerto 587)</option>
                <option value="none">Sin cifrado</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="username">Usuario</label>
                <input id="username" className="input" value={form.username} onChange={set('username')} autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  className="input"
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  autoComplete="new-password"
                  placeholder={current?.password_set ? 'Guardada (déjala vacía para conservarla)' : ''}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="from_address">Email remitente</label>
                <input id="from_address" className="input" type="email" value={form.from_address} onChange={set('from_address')} required />
                <p className="text-xs text-slate-500 mt-1">Normalmente es el mismo que el usuario.</p>
              </div>
              <div>
                <label className="label" htmlFor="from_name">Nombre remitente</label>
                <input id="from_name" className="input" value={form.from_name} onChange={set('from_name')} />
              </div>
            </div>

            {saveNotice && <NoticeLine notice={saveNotice} />}

            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Guardar
              </button>
            </div>
          </form>
        )}

        <form onSubmit={handleTest} className="card-footer space-y-3">
          <label className="label" htmlFor="test_to">Enviar un correo de prueba</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="test_to"
              className="input"
              type="email"
              value={testTo}
              onChange={(event) => setTestTo(event.target.value)}
              required
              placeholder="destinatario@ejemplo.com"
            />
            <button type="submit" className="btn btn-outline shrink-0" disabled={testMutation.isPending || !current?.configured}>
              {testMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Enviar prueba
            </button>
          </div>
          {testNotice && <NoticeLine notice={testNotice} />}
        </form>
      </div>
    </div>
  )
}

function NoticeLine({ notice }: { notice: NonNullable<Notice> }) {
  const Icon = notice.type === 'success' ? CheckCircle2 : XCircle
  const color = notice.type === 'success' ? 'text-green-700' : 'text-red-700'
  return (
    <p className={`flex items-start gap-2 text-sm ${color}`} role="status">
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <span className="break-words">{notice.text}</span>
    </p>
  )
}
