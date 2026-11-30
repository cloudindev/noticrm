"use client";

import React from "react";
import Link from "next/link";
import { ChevronsUpDown, CreditCard, LogOut, Settings, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface Props {
  userName: string;
  userEmail: string;
  initials: string;
  image?: string | null;
  tenantSlug: string;
}

export function UserProfileDropdown({ userName, userEmail, initials, image, tenantSlug }: Props) {
  const item = "flex cursor-pointer items-center gap-2.5 text-[13px]";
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
        <DropdownMenuItem className={item} render={<Link href={`/${tenantSlug}/settings/plans`} />}>
          <CreditCard size={15} className="text-muted-foreground" /> Plan y suscripción
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={`${item} text-red-600`} render={<Link href="/signout" />}>
          <LogOut size={15} /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
