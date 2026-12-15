import { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  ChevronUp,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Network,
  ShieldAlert,
  Sparkles,
  Users as UsersIcon,
  X,
} from 'lucide-react'
import Avatar from '../common/Avatar'
import { useAuth } from '../../context/auth'

const NAV_GROUPS = [
  {
    label: 'Home',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/assessments', label: 'Assessments', icon: ClipboardList },
      { to: '/findings', label: 'Findings', icon: ShieldAlert },
      { to: '/recon', label: 'Recon', icon: Network },
    ],
  },
  {
    label: 'Review',
    items: [
      { to: '/ai', label: 'AI summary', icon: Sparkles },
      { to: '/reports', label: 'Reports', icon: FileText },
      { to: '/audit', label: 'Audit log', icon: History },
    ],
  },
]

const ADMIN_GROUP = {
  label: 'Admin',
  items: [{ to: '/users', label: 'Users', icon: UsersIcon }],
}

function NavItem({ item, onNavigate }) {
  const Icon = item.icon
  return (
    <NavLink to={item.to} end={item.end} onClick={onNavigate} className="ui-nav-link">
      <Icon aria-hidden="true" />
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

function NavGroup({ group, onNavigate }) {
  return (
    <div>
      <p className="ui-nav-section">{group.label}</p>
      <div className="flex flex-col gap-0.5">
        {group.items.map((item) => <NavItem key={item.to} item={item} onNavigate={onNavigate} />)}
      </div>
    </div>
  )
}

function AccountMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const name = user?.full_name || user?.email || 'Account'
  const role = user?.role === 'admin' ? 'Admin' : 'Assessor'

  return (
    <div ref={ref} className="relative border-t border-border p-3">
      {open && (
        <div role="menu" aria-label="Account" className="ui-menu absolute inset-x-3 bottom-[calc(100%-4px)] z-50">
          <div className="border-b border-border px-2.5 pb-2.5 pt-1.5">
            <p className="truncate text-[13px] font-medium text-text-primary">{name}</p>
            <p className="truncate text-[12px] text-text-muted">{user?.email}</p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              role="menuitem"
              data-danger
              className="ui-menu-item"
              onClick={() => { setOpen(false); onSignOut() }}
            >
              <LogOut aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-surface-hover"
      >
        <Avatar seed={user?.email} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-text-primary">{name}</span>
          <span className="block truncate text-[12px] text-text-muted">{role}</span>
        </span>
        <ChevronUp className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    </div>
  )
}

function SidebarContent({ isMobile, onClose }) {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const onNavigate = isMobile ? onClose : undefined

  const signOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-1.5">
          {/* logo.png has ~19% transparent padding on each side; negative margins
              cancel it so the mark sits close to the name. */}
          <img src="/logo.png" alt="" width="40" height="40" className="-ml-2 -mr-1.5 object-contain" />
          <span className="text-[16px] font-semibold tracking-[-0.01em] text-text-primary">penpal</span>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-surface-hover hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => <NavGroup key={group.label} group={group} onNavigate={onNavigate} />)}
        {isAdmin && <NavGroup group={ADMIN_GROUP} onNavigate={onNavigate} />}
      </nav>

      <AccountMenu user={user} onSignOut={signOut} />
    </div>
  )
}

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  return (
    <>
      <aside className="hidden h-full w-58 shrink-0 border-r border-border md:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="ui-drawer-backdrop absolute inset-0 bg-black/60" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-65 border-r border-border">
            <SidebarContent isMobile onClose={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  )
}