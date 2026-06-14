import { NgModule } from '@angular/core';

import { TablerIconsModule } from 'angular-tabler-icons';
import { IconActivity, IconAdjustments, IconArrowsExchange, IconAward, IconBellFilled, IconBellRingingFilled, IconBolt, IconBoltFilled, IconBomb, IconBrandSteam, IconBulb, IconCalendarMonthFilled, IconCaretDownFilled, IconCaretUpFilled, IconChartAreaLineFilled, IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp, IconDeviceGamepad, IconDoor, IconEye, IconEyeFilled, IconEyeOff, IconFileUpload, IconFlask, IconFocus2, IconGhost, IconHelp, IconHomeFilled, IconInfoCircle, IconLink, IconLogout, IconMap, IconMovie, IconPlayerPauseFilled, IconPlayerPlayFilled, IconPlugConnected, IconRefresh, IconSettings, IconSettingsFilled, IconShare, IconShare3, IconSkull, IconSquareArrowUp, IconStack3, IconStar, IconStarFilled, IconStars, IconUpload, IconUser, IconUserCircle, IconX } from 'angular-tabler-icons/icons';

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
  IconLink,
  IconFileUpload,
  IconStarFilled,
  IconInfoCircle,
  IconMap,
  IconBomb,
  IconBolt,
  IconEyeOff,
  IconBulb,
  IconArrowsExchange,
  IconDoor,
  IconShare,
  IconMovie,
  IconUser,
  IconStars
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