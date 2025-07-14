import { NgModule } from '@angular/core';

import { TablerIconsModule } from 'angular-tabler-icons';
import { IconActivity, IconBellFilled, IconBellRingingFilled, IconCalendarMonthFilled, IconChartAreaLineFilled, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp, IconFocus2, IconHomeFilled, IconRefresh, IconShare3, IconSkull, IconSquareArrowUp, IconUpload } from 'angular-tabler-icons/icons';

// Select some icons (use an object, not an array)
const icons = {
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconChevronDown,
  IconBellRingingFilled,
  IconBellFilled,
  IconActivity,
  IconHomeFilled,
  IconCalendarMonthFilled,
  IconChartAreaLineFilled,
  IconFocus2,
  IconSquareArrowUp,
  IconUpload,
  IconRefresh,
  IconShare3,
  IconSkull
};

@NgModule({
  imports: [
    TablerIconsModule.pick(icons)
  ],
  exports: [
    TablerIconsModule
  ]
})

export class IconsModule {}