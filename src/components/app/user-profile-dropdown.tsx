"use client";

import React from "react";
import Link from "next/link";
import { ChevronsUpDown, CreditCard, LifeBuoy, LogOut, Monitor, Moon, Settings, Sun, User as UserIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEMES = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
] as const;

interface Props {
  userName: string;
  userEmail: string;
  initials: string;
  image?: string | null;
  tenantSlug: string;
}

export function UserProfileDropdown({ userName, userEmail, initials, image, tenantSlug }: Props) {
  const item = "flex cursor-pointer items-center gap-2.5 text-[13px]";
  const { theme, resolvedTheme, setTheme } = useTheme();
  const ThemeIcon = resolvedTheme === "dark" ? Moon : Sun;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md p-1.5 hover:bg-muted/70 transition-colors text-left">
        <Avatar className="h-7 w-7 rounded-md">
          {image && <AvatarImage src={image} alt={userName} />}
          <AvatarFallback className="rounded-md bg-[#2f6bff]/10 text-[#2f6bff] text-[11px] font-semibold">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-[13px] font-semibold">{userName}</span>
          <span className="truncate text-[11px] text-muted-foreground">{userEmail}</span>
        </div>
        <ChevronsUpDown size={14} className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuItem className={item} render={<Link href={`/${tenantSlug}/settings/profile`} />}>
          <UserIcon size={15} className="text-muted-foreground" /> Mi perfil
        </DropdownMenuItem>
        <DropdownMenuItem className={item} render={<Link href={`/${tenantSlug}/settings/general`} />}>
          <Settings size={15} className="text-muted-foreground" /> Ajustes
        </DropdownMenuItem>
        <DropdownMenuItem className={item} render={<Link href={`/${tenantSlug}/settings/billing`} />}>
          <CreditCard size={15} className="text-muted-foreground" /> Suscripción
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={item}>
            <ThemeIcon size={15} className="text-muted-foreground" /> Apariencia
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-40">
            <DropdownMenuRadioGroup value={theme ?? "light"} onValueChange={(v) => setTheme(String(v))}>
              {THEMES.map(({ value, label, icon: Icon }) => (
                <DropdownMenuRadioItem key={value} value={value} className={item}>
                  <Icon size={15} className="text-muted-foreground" /> {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem className={item} render={<a href="/ayuda" target="_blank" rel="noopener" />}>
          <LifeBuoy size={15} className="text-muted-foreground" /> Centro de ayuda
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={`${item} text-red-600 dark:text-red-400`} render={<Link href="/signout" />}>
          <LogOut size={15} /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
