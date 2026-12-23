// Every icon in the app comes from here, so the set can be changed in one place.
// They are Ionicons, which look like the iOS ones. Apple's own SF Symbols can't be used on websites.
import {
  IoCardOutline, IoCard, IoCreateOutline, IoCreate, IoGitNetworkOutline, IoGitNetwork, IoMegaphoneOutline, IoMegaphone,
  IoPeopleOutline, IoPeople, IoRibbonOutline, IoRibbon, IoShuffleOutline, IoShuffle, IoTimeOutline, IoTime,
  IoTrophyOutline, IoTrophy, IoWalletOutline, IoWallet, IoCheckmarkCircleOutline, IoCheckmarkCircle
} from 'react-icons/io5'

export {
  IoAddOutline as Plus,
  IoAlertCircleOutline as AlertCircle,
  IoArrowBackOutline as ArrowLeft,
  IoArrowDownOutline as ArrowDown,
  IoArrowForwardOutline as ArrowRight,
  IoArrowUndoOutline as Undo2,
  IoCalendarNumberOutline as CalendarClock,
  IoCalendarOutline as Calendar,
  IoCallOutline as Phone,
  IoCardOutline as CreditCard,
  IoCheckmarkCircleOutline as CheckCircle,
  IoCheckmarkCircleOutline as UserCheck,
  IoCheckmarkOutline as Check,
  IoChevronDownOutline as ChevronDown,
  IoClipboardOutline as ClipboardList,
  IoCloseOutline as X,
  IoCloudOfflineOutline as WifiOff,
  IoCloudUploadOutline as Upload,
  IoCopyOutline as Copy,
  IoCreateOutline as ClipboardPen,
  IoDocumentTextOutline as FileText,
  IoDownloadOutline as FileDown,
  IoEllipsisHorizontal as More,
  IoExpandOutline as Maximize,
  IoEyeOutline as Eye,
  IoFlagOutline as Flag,
  IoGitNetworkOutline as GitMerge,
  IoImageOutline as Image,
  IoInformationCircleOutline as Info,
  IoLinkOutline as Link2,
  IoLocationOutline as MapPin,
  IoLockClosedOutline as Lock,
  IoLockOpenOutline as LockOpen,
  IoLogInOutline as LogIn,
  IoLogOutOutline as LogOut,
  IoMedalOutline as Medal,
  IoMegaphoneOutline as Megaphone,
  IoMenuOutline as Menu,
  IoOpenOutline as ExternalLink,
  IoOptionsOutline as SlidersHorizontal,
  IoPauseOutline as Pause,
  IoPencilOutline as Pencil,
  IoPeopleOutline as Users,
  IoPersonAddOutline as UserPlus,
  IoPersonOutline as User,
  IoPlayOutline as Play,
  IoPrintOutline as Printer,
  IoRadioOutline as Radio,
  IoReceiptOutline as Hash,
  IoRefreshOutline as RefreshCw,
  IoRefreshOutline as RotateCcw,
  IoRemoveOutline as Minus,
  IoRibbonOutline as Award,
  IoSaveOutline as Save,
  IoSearchOutline as Search,
  IoShareOutline as Share2,
  IoShieldCheckmarkOutline as ShieldCheck,
  IoShirtOutline as Shirt,
  IoShuffleOutline as Shuffle,
  IoStatsChartOutline as ChartColumn,
  IoSwapHorizontalOutline as ArrowLeftRight,
  IoTicketOutline as Ticket,
  IoTimeOutline as Clock,
  IoTimeOutline as History,
  IoTrashOutline as Trash2,
  IoTrophyOutline as Trophy,
  IoTvOutline as Monitor,
  IoUnlinkOutline as Unlink,
  IoVolumeHighOutline as Volume,
  IoVolumeMuteOutline as VolumeOff,
  IoWalletOutline as Wallet
} from 'react-icons/io5'

// Ionicons has no court, and its spinner is not the spoked iOS one.
export { Columns3, Loader as Loader2 } from 'lucide-react'

const FILLED = new Map([
  [IoCardOutline, IoCard], [IoCheckmarkCircleOutline, IoCheckmarkCircle], [IoCreateOutline, IoCreate],
  [IoGitNetworkOutline, IoGitNetwork], [IoMegaphoneOutline, IoMegaphone], [IoPeopleOutline, IoPeople],
  [IoRibbonOutline, IoRibbon], [IoShuffleOutline, IoShuffle], [IoTimeOutline, IoTime],
  [IoTrophyOutline, IoTrophy], [IoWalletOutline, IoWallet]
])

/** The solid version of a menu icon, for the selected tab. */
export const filled = icon => FILLED.get(icon) || icon
