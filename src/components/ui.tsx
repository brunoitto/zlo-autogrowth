import Image from 'next/image';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
export function Brand() { return <span className="brand"><span className="brand-logo"><Image src="/zlo-logo-branco.png" alt="ZLO" width={1536} height={1024} sizes="240px" /></span><i/><span>AutoGrowth</span></span> }
export function Button({ children, href = '#contato', secondary = false }: { children: ReactNode; href?: string; secondary?: boolean }) { return <a className={`button ${secondary ? 'button-secondary' : ''}`} href={href}>{children}<ArrowUpRight size={17}/></a> }
export function Eyebrow({ children }: {children: ReactNode}) { return <p className="eyebrow"><span/>{children}</p> }
export function SectionTitle({ label, title, text }: { label: string; title: ReactNode; text?: string }) { return <div className="section-title"><Eyebrow>{label}</Eyebrow><h2>{title}</h2>{text && <p className="muted">{text}</p>}</div> }
export function Feature({ icon: Icon, title, children }: {icon: LucideIcon; title: string; children: ReactNode}) { return <article className="feature"><Icon size={21}/><h3>{title}</h3><p>{children}</p></article> }
export function Demo({ future = false }: {future?: boolean}) { return <span className="demo"><span/>{future ? 'Visão de produto · recurso previsto' : 'Dados demonstrativos'}</span> }
