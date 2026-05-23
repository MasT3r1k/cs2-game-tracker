import { NgModule } from '@angular/core';

import { TablerIconsModule } from 'angular-tabler-icons';
import { IconActivity, IconBellFilled, IconBellRingingFilled, IconBoltFilled, IconCalendarMonthFilled, IconCaretDownFilled, IconCaretUpFilled, IconChartAreaLineFilled, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp, IconDeviceGamepad, IconEye, IconFlask, IconFocus2, IconGhost, IconHelp, IconHomeFilled, IconPlayerPauseFilled, IconPlayerPlayFilled, IconRefresh, IconSettingsFilled, IconShare3, IconSkull, IconSquareArrowUp, IconUpload, IconX } from 'angular-tabler-icons/icons';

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
  IconSkull,
  IconCaretDownFilled,
  IconCaretUpFilled,
  IconBoltFilled,
  IconPlayerPlayFilled,
  IconPlayerPauseFilled,
  IconSettingsFilled,
  IconX,
  IconFlask,
  IconGhost,
  IconEye,
  IconHelp,
  IconDeviceGamepad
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