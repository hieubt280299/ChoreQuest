import {
  Cake,
  CalendarRange,
  CalendarWeeks,
  Clock,
  Coins,
  Heart,
  Lightbulb,
  Link,
  Shield,
  Shirt,
  ShoppingCart,
  SortVertical,
  Sparkles,
  TrendingUp,
  Trophy,
  Zap,
} from 'pixelarticons/react';
import type { SkillDefinition } from '../../types';
import { Icon } from './Icon';
import { Ticket } from './pixel/TicketIcon';

const icons = {
  sparkles: Sparkles,
  chef: Cake,
  coins: Coins,
  zap: Zap,
  hearts: Heart,
  shirt: Shirt,
  cart: ShoppingCart,
  lightbulb: Lightbulb,
  shield: Shield,
  clock: Clock,
  ticket: Ticket,
  trending: TrendingUp,
  link: Link,
  trophy: Trophy,
  seesaw: SortVertical,
  // Weekday Warrior (Monday to Friday) and Weekend Hero (Saturday and Sunday), v1.11.
  weekday: CalendarWeeks,
  weekend: CalendarRange,
};

export function SkillIcon({ icon, size = 24 }: { icon: SkillDefinition['icon']; size?: 12 | 24 | 36 }) {
  return <Icon as={icons[icon]} size={size} />;
}
