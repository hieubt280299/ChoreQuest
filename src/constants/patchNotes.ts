import type { LanguageCode } from '../types';

export type PatchSection = 'features' | 'balance' | 'levels' | 'skills' | 'quests' | 'fixes' | 'performance';
/** Every section a release's notes may use. `levels`, `skills` and `quests` are shown inside "Balance adjustments". */
export const PATCH_SECTIONS: PatchSection[] = ['features', 'balance', 'levels', 'skills', 'quests', 'fixes', 'performance'];
/** The sections shown as headings, in order. */
export const PATCH_HEADINGS: PatchSection[] = ['features', 'balance', 'fixes', 'performance'];
/** Sub-sections of "Balance adjustments", after its general notes (if any). */
export const BALANCE_PARTS: PatchSection[] = ['levels', 'skills', 'quests'];

/** A headline feature, shown as a card at the top of "Major features": an icon, a "New" tag, its name and one or two short sentences. */
export interface PatchHighlight {
  icon: 'boss' | 'shield' | 'skills' | 'themes';
  title: Record<LanguageCode, string>;
  text?: Record<LanguageCode, string>;
  /** New skills instead of a text: just their names, each with its full description in a tooltip. */
  skills?: string[];
}

/** One release's "What's New" notes, in plain language for players (empty sections aren't shown). */
export interface VersionConfig {
  version: string;
  /** Release date, `YYYY-MM-DD`. */
  date: string;
  /** The new features players should see first (v1.11). Smaller ones go in `notes.features`, as a list under them. */
  highlights?: PatchHighlight[];
  notes: Partial<Record<PatchSection, Record<LanguageCode, string[]>>>;
}

/**
 * Release notes, newest first. The first entry is the current app version (kept equal to package.json's
 * `version`, which the tests check): players see it once after updating, and any time from Settings.
 */
export const PATCH_NOTES: VersionConfig[] = [
  {
    version: '1.11.0',
    date: '2026-12-26',
    highlights: [
      {
        icon: 'boss',
        title: { en: 'Weekly Boss Raid', vi: 'Đánh trùm hằng tuần' },
        text: {
          en: 'A new boss arrives every Monday. Finish quests to beat it by Sunday night and win reward cards.',
          vi: 'Mỗi thứ Hai có một con trùm mới xuất hiện. Hai bạn làm nhiệm vụ để hạ nó trước khi hết Chủ nhật và nhận thẻ thưởng.',
        },
      },
      {
        icon: 'shield',
        title: { en: 'Streak Shield', vi: 'Khiên chuỗi' },
        text: { en: 'Use one on a busy day to keep all your streaks.', vi: 'Bạn dùng khiên vào ngày bận rộn để giữ mọi chuỗi của mình.' },
      },
      {
        icon: 'skills',
        title: { en: 'New skills', vi: 'Kỹ năng mới' },
        skills: ['weekday-warrior', 'weekend-hero'],
      },
      {
        icon: 'themes',
        title: { en: 'Livelier themes', vi: 'Giao diện sống động hơn' },
        text: { en: 'Every theme has its own Wheel, and its scene changes from day to night.', vi: 'Mỗi giao diện có Vòng quay riêng, và khung cảnh thay đổi theo ngày đêm.' },
      },
    ],
    notes: {
      skills: {
        en: [
          "Nerf: Fortune's Favor no longer gives 2 Normal Tickets per level-up. Spin gold bonus unchanged.",
          'Nerf: Gold Interest now pays 0.5/1/1.5/2% a day, up to 8/16/24/32 gold, instead of 1/2/3/4% up to 12/20/28/36.',
          'Nerf: Golden Touch now gives 6/12/18/24% gold instead of 7/14/21/28%.',
          'Nerf: Fast Learner now gives 7/12/17/22% XP instead of 16/24/32/40%. Bonus per character level unchanged.',
          'Nerf: Steady Worker now gives 8/16/24/32% instead of 9/18/27/36%.',
          'Buff: Laundry Pro now gives 30/55/80/105% instead of 25/45/65/85%.',
          'Buff: Heavy Lifter now gives 25/45/65/85% XP and gold instead of 15/30/45/60% XP and 20/40/60/80% gold.',
          'Buff: Team Player now gives 30/60/90/120% XP and 40/80/120/160% gold instead of 20/40/60/80%.',
          'Buff: Tag Team now gives 40/70/100/130% XP and gold instead of 25/50/75/100% gold.',
          'Buff: Master Chef now gives 15/30/45/60% instead of 14/28/42/56%.',
          'Buff: Speed Cleaner now gives 10/20/30/40% gold instead of 8/16/24/32%. XP unchanged.',
          'Adjusted: Errand Runner now gives 20/40/60/80% instead of 25/40/55/70%.',
          'Adjusted: Quick Hands now gives 12/24/36/48% instead of 15/25/35/45%.',
          'Adjusted: Seesaw now gives 10/20/30/40% gold while behind or tied (was 6/12/18/24%) and 8/16/24/32% XP while leading (was 10/20/30/40%).',
        ],
        vi: [
          'Giảm sức mạnh: Vòng quay hào phóng (tên cũ: Kiếm vé may mắn) không còn tặng 2 vé thường mỗi lần lên cấp. Thưởng vàng khi quay giữ nguyên.',
          'Giảm sức mạnh: Tích tiểu thành đại giờ trả lãi 0,5/1/1,5/2% số vàng bạn có mỗi ngày, tối đa 8/16/24/32 vàng, thay vì 1/2/3/4% và tối đa 12/20/28/36.',
          'Giảm sức mạnh: Bàn tay vàng giờ cho thêm 6/12/18/24% vàng thay vì 7/14/21/28%.',
          'Giảm sức mạnh: Học nhanh giờ cho thêm 7/12/17/22% EXP thay vì 16/24/32/40%. Thưởng theo cấp nhân vật giữ nguyên.',
          'Giảm sức mạnh: Chăm chỉ giờ cho thêm 8/16/24/32% EXP và vàng thay vì 9/18/27/36%.',
          'Tăng sức mạnh: Chuyên gia giặt giũ giờ cho thêm 30/55/80/105% EXP và vàng thay vì 25/45/65/85%.',
          'Tăng sức mạnh: Lực sĩ việc nặng giờ cho thêm 25/45/65/85% EXP và vàng thay vì 15/30/45/60% EXP và 20/40/60/80% vàng.',
          'Tăng sức mạnh: Đồng đội giờ cho thêm 30/60/90/120% EXP và 40/80/120/160% vàng thay vì 20/40/60/80%.',
          'Tăng sức mạnh: Tiếp sức giờ cho thêm 40/70/100/130% EXP và vàng thay vì 25/50/75/100% vàng.',
          'Tăng sức mạnh: Đầu bếp chính giờ cho thêm 15/30/45/60% EXP và vàng thay vì 14/28/42/56%.',
          'Tăng sức mạnh: Dọn siêu tốc giờ cho thêm 10/20/30/40% vàng thay vì 8/16/24/32%. EXP giữ nguyên.',
          'Điều chỉnh: Việc vặt giờ cho thêm 20/40/60/80% EXP và vàng thay vì 25/40/55/70%.',
          'Điều chỉnh: Nhanh tay giờ cho thêm 12/24/36/48% EXP và vàng thay vì 15/25/35/45%.',
          'Điều chỉnh: Bập bênh giờ cho thêm 10/20/30/40% vàng khi bạn có ít vàng hơn hoặc bằng người ấy (trước là 6/12/18/24%), và 8/16/24/32% EXP khi bạn có nhiều vàng hơn (trước là 10/20/30/40%).',
        ],
      },
      quests: {
        en: [
          'Cooking quests: 35 XP and 35 gold instead of 40 / 40.',
          'Heavy quests: Vacuum House and Mop House 37 / 37 instead of 42 / 42, Supermarket Shopping 40 / 40 instead of 45 / 45, Clean Bathroom 50 XP / 55 gold instead of 55 / 60.',
          'Heavy quests now start at 36 XP instead of 41.',
          'Streak Freezes: 2 per Chronicle instead of 3.',
        ],
        vi: [
          'Nhiệm vụ nấu ăn: 35 EXP và 35 vàng thay vì 40 / 40.',
          'Việc nặng: Hút bụi nhà và Lau nhà 37 / 37 thay vì 42 / 42, Đi siêu thị 40 / 40 thay vì 45 / 45, Cọ rửa nhà vệ sinh 50 EXP / 55 vàng thay vì 55 / 60.',
          'Việc nặng giờ bắt đầu từ 36 EXP thay vì 41.',
          'Đóng băng chuỗi: 2 lần mỗi Mùa thay vì 3.',
        ],
      },
      fixes: {
        en: ['Fixed the Wheel of Fortune showing your new gold, or the Normal Ticket back from a Golden Ticket, before it stopped.'],
        vi: ['Đã sửa lỗi Vòng quay may mắn hiện vàng mới, hoặc vé thường được trả lại từ Vé vàng, trước khi vòng quay dừng.'],
      },
    },
  },
  {
    version: '1.10.1',
    date: '2026-12-12',
    notes: {
      features: {
        en: ['Calendar: each day’s log now shows the Gold Interest you earned.'],
        vi: ['Lịch Mùa: nhật ký mỗi ngày giờ hiện vàng lãi bạn nhận được.'],
      },
      fixes: {
        en: [
          'Resolved an issue where Gold Interest could start a day late when learned just before midnight.',
          'Fixed the Gold Interest description leaving out that late quests don’t count.',
        ],
        vi: [
          'Đã khắc phục lỗi Tích tiểu thành đại có thể bắt đầu trễ một ngày khi học ngay trước nửa đêm.',
          'Đã sửa lỗi mô tả Tích tiểu thành đại thiếu ý nhiệm vụ làm trễ không được tính.',
        ],
      },
    },
  },
  {
    version: '1.10.0',
    date: '2026-12-09',
    notes: {
      features: {
        en: [
          'New theme: Christmas Eve. Snow, twinkling lights and a cozy cabin.',
          'New outfits: Toymaker and Snow Fairy, dressed like Santa.',
          'Christmas wheel: candy-cane rim and snowy slices with the Christmas Eve theme.',
          'Free Christmas look: wear the new theme and outfits from 16/12 to 25/12!',
          'Holiday break: moderators can start the next Chronicle later. Gold, XP and streaks wait for you.',
        ],
        vi: [
          'Giao diện mới: Đêm Giáng Sinh. Tuyết rơi, đèn nháy và căn nhà gỗ ấm cúng.',
          'Trang phục mới: Thợ làm đồ chơi và Tiên tuyết, phong cách Ông già Noel.',
          'Vòng quay Giáng Sinh: viền kẹo gậy và ô tuyết trắng khi dùng giao diện Đêm Giáng Sinh.',
          'Diện đồ Giáng Sinh miễn phí: mặc giao diện và trang phục mới từ 16/12 đến 25/12!',
          'Nghỉ lễ: người quản lý có thể cho Mùa sau bắt đầu muộn hơn. Vàng, EXP và chuỗi được giữ nguyên.',
        ],
      },
      fixes: {
        en: ['Fixed the Wheel of Fortune sometimes showing without its colours on phones.'],
        vi: ['Đã sửa lỗi Vòng quay may mắn đôi khi bị mất màu nền trên điện thoại.'],
      },
    },
  },
  {
    version: '1.9.0',
    date: '2026-11-25',
    notes: {
      features: {
        en: [
          'New "Get the app" button: install ChoreQuest in one tap.',
          'New skill Seesaw: behind? Bonus gold. Ahead? Bonus XP.',
          'Lucky Quest: one quest a day pays x2 gold. Find the star!',
          'Chronicle results: awards, a gold race chart and how you won. Replay them from History.',
          'Winner gets a Champion crown, a trophy count, and picks a theme or 2 Golden Tickets.',
          'Both of you can fix any quest. Late quests: until noon.',
          'Fixing a quest never fails. You keep your level, even with negative XP.',
        ],
        vi: [
          'Nút "Tải ứng dụng" mới: cài ChoreQuest chỉ với một chạm.',
          'Kỹ năng mới Bập bênh: khi có ít vàng hơn người ấy, bạn nhận thêm vàng; khi có nhiều vàng hơn, bạn nhận thêm EXP.',
          'Nhiệm vụ may mắn: mỗi ngày một nhiệm vụ x2 vàng. Tìm ngôi sao nhé!',
          'Kết quả Mùa: danh hiệu, biểu đồ đua vàng và cách thắng. Xem lại trong Lịch sử.',
          'Người thắng được vương miện Vô địch, đếm cúp, và chọn chủ đề hoặc 2 Vé vàng.',
          'Cả hai bạn đều sửa được mọi nhiệm vụ. Nhiệm vụ trễ sửa được đến 12 giờ trưa.',
          'Bạn luôn sửa được nhiệm vụ, và nhân vật vẫn giữ cấp kể cả khi EXP bị âm.',
        ],
      },
      levels: {
        en: ['Leveling now needs more XP.', 'Claim your daily ticket or send a heart: +3 XP each.'],
        vi: ['Lên cấp giờ cần nhiều EXP hơn.', 'Nhận vé hằng ngày hoặc gửi tim: +3 EXP mỗi lần.'],
      },
      skills: {
        en: [
          'Buffs: Golden Touch, Quick Hands, Errand Runner, Laundry Pro, Heavy Lifter, Master Chef, Team Player, Steady Worker, Tag Team.',
          'Nerfs: Gold Interest, Fast Learner, Fortune’s Favor.',
          'Gold Interest only pays after a day with a quest.',
          'Fortune’s Favor: +2 tickets every level up.',
        ],
        vi: [
          'Tăng sức mạnh: Bàn tay vàng, Nhanh tay, Việc vặt, Chuyên gia giặt giũ, Lực sĩ việc nặng, Đầu bếp chính, Đồng đội, Chăm chỉ, Tiếp sức.',
          'Giảm sức mạnh: Tích tiểu thành đại, Học nhanh, Kiếm vé may mắn.',
          'Tích tiểu thành đại chỉ trả lãi sau ngày có làm nhiệm vụ.',
          'Kiếm vé may mắn: +2 vé mỗi lần lên cấp.',
        ],
      },
      quests: {
        en: [
          'Streak gold for days 3 to 10: now 3/4/5/6/7/8/9/10 instead of 1/1/2/3/5/8/13/21.',
          'Laundry quests: +2 gold. Big quests: a bit less gold.',
        ],
        vi: [
          'Vàng chuỗi từ ngày 3 đến ngày 10: giờ là 3/4/5/6/7/8/9/10 thay vì 1/1/2/3/5/8/13/21.',
          'Nhiệm vụ giặt giũ: +2 vàng. Nhiệm vụ lớn: bớt chút vàng.',
        ],
      },
    },
  },
  {
    version: '1.8.1',
    date: '2026-11-17',
    notes: {
      fixes: {
        en: [
          'Fixed old data showing after coming back to the app.',
          'Resolved an issue where your partner could see your wheel prize before the wheel stopped.',
          'Fixed tips looking cut off at the edge of a card.',
        ],
        vi: [
          'Đã sửa lỗi hiện dữ liệu cũ khi quay lại app.',
          'Đã khắc phục lỗi người ấy thấy phần thưởng vòng quay trước khi vòng quay dừng.',
          'Đã sửa lỗi lời giải thích trông như bị cắt ở mép thẻ.',
        ],
      },
    },
  },
  {
    version: '1.8.0',
    date: '2026-11-05',
    notes: {
      features: {
        en: [
          'Send your partner a heart once a day. They get a free ticket, and hearts show on their card.',
          'Streak Freezes: on a day you do nothing, one keeps your streaks safe. You get 3 each Chronicle.',
          'Turn on notifications in Settings to hear about hearts, get a 9 PM reminder and know when a new Chronicle starts.',
          'Tap the level bars on a skill to see every level.',
        ],
        vi: [
          'Bạn gửi tim cho người ấy được mỗi ngày một lần. Người ấy được tặng một vé, và trái tim hiện trên thẻ nhân vật.',
          'Đóng băng chuỗi: hôm nào bận không làm nhiệm vụ nào, chuỗi của bạn vẫn được giữ. Mỗi Mùa được 3 lần.',
          'Bật thông báo trong Cài đặt để biết khi có tim, được nhắc lúc 9 giờ tối và khi Mùa mới bắt đầu.',
          'Chạm vào thanh cấp của kỹ năng để xem chỉ số mọi cấp.',
        ],
      },
      balance: {
        en: [
          'Skills got new values, and all your skill points are back so you can choose again.',
          'Shop Savvy is now Errand Runner, and it helps with everyday chores too.',
          'Synergistic Streak is now Tag Team: do your partner’s streak quest to earn extra gold. Do it alone and you get their streak gold too.',
          'Mop House now gives 42 XP and 45 gold.',
        ],
        vi: [
          'Kỹ năng có chỉ số mới, và bạn được trả lại hết điểm để chọn lại.',
          'Đi chợ sành sỏi giờ là Việc vặt, giúp cả việc chung hằng ngày.',
          'Cộng hưởng giờ là Tiếp sức: làm nhiệm vụ người ấy đang có chuỗi để nhận thêm vàng. Nếu bạn làm một mình, bạn nhận cả vàng chuỗi của người ấy.',
          'Lau nhà giờ cho 42 kinh nghiệm và 45 vàng.',
        ],
      },
    },
  },
  {
    version: '1.7.2',
    date: '2026-11-03',
    notes: {
      fixes: {
        en: ['Tips always show on top now. The calendar and other boxes can’t hide them.', 'Tips open on the first tap.'],
        vi: ['Lời giải thích giờ luôn hiện trên cùng, không còn bị lịch hay ô khác che mất.', 'Lời giải thích mở ngay từ lần chạm đầu.'],
      },
    },
  },
  {
    version: '1.7.1',
    date: '2026-11-03',
    notes: {
      features: {
        en: [
          'The app now updates itself. No need to close and reopen it.',
          'Settings has an About section with the app version and What’s New.',
          'Quick, Moderate and Heavy are now called “Task size”.',
        ],
        vi: [
          'Ứng dụng giờ tự cập nhật, không cần đóng rồi mở lại.',
          'Cài đặt có mục Thông tin, gồm phiên bản và Có gì mới.',
          'Việc nhanh, Việc vừa và Việc nặng giờ gọi là “Mức việc”.',
        ],
      },
      fixes: {
        en: [
          'Wheel numbers face the way they used to again.',
          'Skill filters only show when they have skills to learn.',
          'Skill tips on Home and your partner’s skills show just the current level.',
        ],
        vi: [
          'Số trên Vòng quay lại quay theo hướng như trước.',
          'Bộ lọc kỹ năng chỉ hiện khi còn kỹ năng để học.',
          'Lời giải thích kỹ năng ở Nhà và kỹ năng của người ấy chỉ hiện cấp hiện tại.',
        ],
      },
    },
  },
  {
    version: '1.7.0',
    date: '2026-11-01',
    notes: {
      features: {
        en: [
          'Finish a quest with one tap. Made a mistake? Tap Undo.',
          'A shorter quest list: finished quests tuck away under “Done today”.',
          'Home now shows what to do today, and helps new players get started.',
          'Invite your partner with a link. No code to type.',
          'Skills are easier to compare and easy to filter.',
          'Find the Wardrobe in More and in Settings.',
        ],
        vi: [
          'Hoàn thành nhiệm vụ chỉ với một chạm. Lỡ tay? Chạm Hoàn tác.',
          'Danh sách nhiệm vụ gọn hơn: việc đã xong nằm gọn trong “Đã xong hôm nay”.',
          'Trang Nhà cho biết hôm nay nên làm gì, và giúp người mới bắt đầu.',
          'Mời người ấy bằng một đường dẫn, không cần gõ mã.',
          'Kỹ năng dễ so sánh hơn và lọc được theo loại.',
          'Tủ đồ giờ có trong Thêm và Cài đặt.',
        ],
      },
      fixes: {
        en: ['Numbers are easier to read: a 0 no longer looks like an 8.', 'Buttons are bigger and easier to tap.', 'The calendar’s month labels now fit.'],
        vi: ['Chữ số dễ đọc hơn: số 0 không còn giống số 8.', 'Nút to hơn, dễ chạm hơn.', 'Tên tháng trên lịch không còn bị tràn.'],
      },
    },
  },
  {
    version: '1.6.0',
    date: '2026-11-01',
    notes: {
      features: {
        en: [
          'Sign in with Google: one tap and you’re in.',
          'Already playing? Google opens your same account, so you keep all your progress.',
          'Change language in one tap with the new button at the top.',
        ],
        vi: [
          'Đăng nhập bằng Google: chỉ một chạm là vào.',
          'Đã chơi rồi? Google mở đúng tài khoản của bạn, nên mọi tiến trình vẫn còn nguyên.',
          'Đổi ngôn ngữ chỉ với một chạm bằng nút mới ở trên cùng.',
        ],
      },
    },
  },
  {
    version: '1.5.1',
    date: '2026-10-27',
    notes: {
      features: {
        en: [
          'A tidier Settings page: everything is grouped into Preferences, Household and Account.',
          'Cleaner character cards: your gold and tickets sit together in one bar.',
          'The Wardrobe has two tabs: Themes and Avatars.',
          'Forgot your password? Tap “Forgot password?” on the sign-in screen to get a reset link by email.',
          'Vietnamese is now the default language, with clearer wording throughout.',
        ],
        vi: [
          'Trang Cài đặt gọn gàng hơn: mọi thứ được xếp vào Tùy chọn, Gia đình và Tài khoản.',
          'Thẻ nhân vật gọn hơn: vàng và vé nằm chung một thanh.',
          'Tủ đồ có hai thẻ: Chủ đề và Nhân vật.',
          'Quên mật khẩu? Chạm “Quên mật khẩu?” ở màn hình đăng nhập để nhận đường dẫn đặt lại qua email.',
          'Tiếng Việt giờ là ngôn ngữ mặc định, với cách diễn đạt rõ ràng hơn.',
        ],
      },
      fixes: {
        en: ['Tips on the Home cards are no longer hidden behind the other card.'],
        vi: ['Lời giải thích trên thẻ ở Nhà không còn bị thẻ bên cạnh che mất.'],
      },
    },
  },
  {
    version: '1.5.0',
    date: '2026-10-26',
    notes: {
      features: {
        en: [
          'Chronicle summary: the first time you open the app in a new Chronicle, see who won the last one, both players’ gold and MVP days, and how the prize money was split.',
          'Rewards for both players: when a Chronicle ends, each of you unlocks a new avatar, and the winner also unlocks a new theme.',
          'Effort levels: a moderator can turn them on for Moderate quests in Quest configuration. When you complete one, pick Light (half XP and gold), Normal or Heavy (1.5× XP and gold).',
          'What’s New: notes like these show once after each update. Open them again any time from Settings.',
          'Ticket tips: tap “Normal Tickets” or “Golden Tickets” in a skill description to see what they do.',
        ],
        vi: [
          'Tổng kết Mùa: lần đầu mở ứng dụng trong Mùa mới, xem ai thắng Mùa trước, vàng và số ngày MVP của mỗi người, và tiền thưởng được chia thế nào.',
          'Phần thưởng cho cả hai: khi một Mùa kết thúc, mỗi người mở khóa một nhân vật mới, người thắng còn mở khóa thêm một chủ đề mới.',
          'Mức độ công sức: người quản lý có thể bật cho nhiệm vụ Vừa trong Cấu hình nhiệm vụ. Khi hoàn thành, chọn Nhẹ (nửa kinh nghiệm và vàng), Thường hoặc Nặng (x1,5 kinh nghiệm và vàng).',
          'Có gì mới: ghi chú như thế này hiện một lần sau mỗi bản cập nhật. Mở lại bất cứ lúc nào trong Cài đặt.',
          'Giải thích vé: chạm “vé thường” hoặc “vé vàng” trong mô tả kỹ năng để xem công dụng.',
        ],
      },
      balance: {
        en: [
          'Dishwashing (lunch and dinner): 28 XP and 30 gold.',
          'Cooking (lunch, dinner and pet food): 40 XP and 42 gold.',
          'Vacuuming: 42 XP and 42 gold.',
          'Master Chef now also gives 4 / 8 / 12 / 16% more XP on cooking quests.',
          'Laundry Pro now also gives 4 / 8 / 12 / 16% more XP on laundry quests.',
          'Golden Touch: 6 / 12 / 18 / 24% more gold on every quest.',
          'Gold Interest: 2 / 3 / 4 / 5% a day (still at most 100 gold a day, from Day 2).',
        ],
        vi: [
          'Rửa bát (trưa và tối): 28 kinh nghiệm và 30 vàng.',
          'Nấu ăn (trưa, tối và đồ ăn thú cưng): 40 kinh nghiệm và 42 vàng.',
          'Hút bụi: 42 kinh nghiệm và 42 vàng.',
          'Đầu bếp chính giờ còn cho thêm 4 / 8 / 12 / 16% kinh nghiệm khi nấu ăn.',
          'Chuyên gia giặt giũ giờ còn cho thêm 4 / 8 / 12 / 16% kinh nghiệm khi giặt giũ.',
          'Bàn tay vàng: thêm 6 / 12 / 18 / 24% vàng từ mọi nhiệm vụ.',
          'Tích tiểu thành đại: 2 / 3 / 4 / 5% mỗi ngày (vẫn tối đa 100 vàng mỗi ngày, từ ngày thứ 2).',
        ],
      },
      fixes: {
        en: ['Words are easier to read in every theme.', 'You always see your Wheel prize now, even if you tap away while it spins.'],
        vi: ['Chữ dễ đọc hơn ở mọi chủ đề.', 'Bạn luôn thấy phần thưởng Vòng quay, kể cả khi bấm sang chỗ khác lúc đang quay.'],
      },
    },
  },
];

export const APP_VERSION = PATCH_NOTES[0].version;
