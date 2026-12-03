import type { RichKit } from '@sabeel-institute/app-kit/rich-text/ui';
import { Sheet } from './components/Sheet';
import { Icon } from './icons';
import { openRichHref } from './openLink';
import { getTheme } from './theme';

/** What app-kit's rich text takes from this app: its colours, sheet, icons and link opening. */
export const RICH_KIT: RichKit = {
  theme: getTheme(),
  Sheet,
  Icon: (p) => <Icon {...p} />,
  openLink: openRichHref,
};
