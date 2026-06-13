import { NgModule } from '@angular/core';

import { TablerIconsModule } from 'angular-tabler-icons';
import { IconActivity, IconAdjustments, IconAward, IconBellFilled, IconBellRingingFilled, IconBoltFilled, IconBrandSteam, IconCalendarMonthFilled, IconCaretDownFilled, IconCaretUpFilled, IconChartAreaLineFilled, IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp, IconDeviceGamepad, IconEye, IconEyeFilled, IconFlask, IconFocus2, IconGhost, IconHelp, IconHomeFilled, IconLogout, IconPlayerPauseFilled, IconPlayerPlayFilled, IconPlugConnected, IconRefresh, IconSettings, IconSettingsFilled, IconShare3, IconSkull, IconSquareArrowUp, IconStack3, IconStar, IconUpload, IconUserCircle, IconX } from 'angular-tabler-icons/icons';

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
  IconEyeFilled,
  IconHelp,
  IconDeviceGamepad,
  IconStack3,
  IconStar,
  IconAward,
  IconSettings,
  IconCheck,
  IconUserCircle,
  IconLogout,
  IconBrandSteam,
  IconAdjustments,
  IconPlugConnected,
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