/**
 * The settings groups and their sections, in the order they appear. One list
 * feeds the desktop rail and the mobile index, so the two cannot drift.
 *
 * Account sits first because your own name and picture are what settings is most
 * often opened for, and the one destructive link has a group of its own at the
 * end rather than sitting under a heading that invites a browse.
 */

import {
  Bell,
  Clock,
  History,
  KeyRound,
  Languages,
  Link2,
  MonitorSmartphone,
  Palette,
  ShieldCheck,
  UserRound,
  UserX,
} from "lucide-react";
import type { SettingsGroup } from "@/app/(app)/app/settings/sections/sections.types";

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    label: "Account",
    sections: [
      {
        href: "/app/settings/profile",
        label: "Profile",
        description: "Your name and your picture",
        icon: UserRound,
      },
    ],
  },
  {
    label: "Preferences",
    sections: [
      {
        href: "/app/settings/appearance",
        label: "Appearance",
        description: "Light, dark, or whatever your device uses",
        icon: Palette,
      },
      {
        href: "/app/settings/language",
        label: "Language",
        description: "The language the app speaks",
        icon: Languages,
      },
      {
        href: "/app/settings/time-zone",
        label: "Time zone",
        description: "The clock your dates and notifications are read on",
        icon: Clock,
      },
      {
        href: "/app/settings/notifications",
        label: "Notifications",
        description: "Which ones reach you, and where",
        icon: Bell,
      },
    ],
  },
  {
    label: "Security",
    sections: [
      {
        href: "/app/settings/password",
        label: "Password",
        description: "Change it, or set your first one",
        icon: KeyRound,
      },
      {
        href: "/app/settings/two-factor",
        label: "Two-factor authentication",
        description: "A code from your phone at sign-in",
        icon: ShieldCheck,
      },
      {
        href: "/app/settings/connected-accounts",
        label: "Connected accounts",
        description: "The accounts you sign in with",
        icon: Link2,
      },
      {
        href: "/app/settings/devices",
        label: "Devices and sessions",
        description: "Where you are signed in, and how to sign out",
        icon: MonitorSmartphone,
      },
      {
        href: "/app/settings/activity",
        label: "Account activity",
        description: "Sign-ins, and every change made to your account",
        icon: History,
      },
    ],
  },
  {
    label: "Deactivate",
    sections: [
      {
        href: "/app/settings/deactivate",
        label: "Deactivate account",
        description: "Close your account for good",
        icon: UserX,
        destructive: true,
      },
    ],
  },
];
