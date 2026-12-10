import type { GuideDefinition, GuideStep, GuideWriteRule } from './guidance';

const trips = '/trips';
const packages = '/trips?tab=packages';
const categories = '/trips?tab=collections';
const requests = '/requests?status=all';
const translations = '/translations';
const media = '/media';
const tripPhotos = '/trips?action=photos';
const contact = '/website?tab=contact';
const tripEditor = /^\/trips\/[^/?#]+(?:[?#].*)?$/;
const packageEditor = /^\/packages\/[^/?#]+(?:[?#].*)?$/;
const requestEditor = /^\/requests\/[^/?#]+(?:[?#].*)?$/;
const mediaEditor = /^\/media\/[^/?#]+(?:[?#].*)?$/;

function click(target: string, label: string, route?: RegExp): GuideStep {
  return { target, label, when: 'click', ...(route ? { route } : {}) };
}

function change(target: string, label: string): GuideStep {
  return { target, label, when: 'change' };
}

function read(target: string, label: string, route?: RegExp): GuideStep {
  return { target, label, when: 'manual', ...(route ? { route } : {}) };
}

function save(
  target: string,
  label: string,
  write: GuideWriteRule | GuideWriteRule[],
): GuideStep {
  return { target, label, write };
}

function rule(
  path: RegExp,
  method: string,
  condition?: { status?: string; field?: string; publish?: boolean },
): GuideWriteRule {
  return { path, method, ...condition };
}

function guide(
  id: string,
  label: string,
  category: string,
  route: string,
  permission: GuideDefinition['permission'],
  steps: GuideStep[],
  keywords: string[] = [],
): GuideDefinition {
  return {
    id,
    label,
    category,
    route,
    ...(permission ? { permission } : {}),
    steps,
    keywords,
  };
}

const openRequest = click('request-open', 'guideChooseRequest');
const requestMenu = click('request-status-menu', 'changeStatus', requestEditor);
const openTrip = click('trip-edit', 'guideChooseTrip');
const openPackage = click('package-open', 'handoffEditPackage');
const openCategory = click('category-open', 'handoffEditCategory');
const openPhotoTab = click('trip-photos', 'guideChooseTripPhotos');
const requestPatch = /^\/v1\/admin\/requests\/[^/]+$/;
const tripBasics = /^\/v1\/admin\/trips\/[^/]+\/basics$/;
const tripSchedule = /^\/v1\/admin\/trips\/[^/]+\/schedule$/;
const tripPrices = /^\/v1\/admin\/trips\/[^/]+\/prices$/;
const tripMedia = /^\/v1\/admin\/trips\/[^/]+\/media$/;
const tripPublish = /^\/v1\/admin\/trips\/[^/]+\/publish$/;
const tripHide = /^\/v1\/admin\/trips\/[^/]+\/unpublish$/;
const packagePatch = /^\/v1\/admin\/packages\/[^/]+$/;
const settingsPut = /^\/v1\/admin\/settings$/;
const translationReview = /^\/v1\/admin\/i18n\/review$/;
const homepagePut = /^\/v1\/admin\/homepage$/;

const basics = click(
  'trip-task-information',
  'tripTaskInformation',
  tripEditor,
);
const schedule = click('trip-task-schedule', 'tripTaskSchedule', tripEditor);
const prices = click('trip-task-prices', 'prices', tripEditor);
const story = click('trip-task-itinerary', 'tripTaskItinerary', tripEditor);
const tripSave = (path: RegExp, method = 'PATCH', field?: string) =>
  save(
    'editor-save',
    'editSaveChanges',
    rule(path, method, field ? { field } : undefined),
  );
const upload = (label: string, kind: 'image' | 'video') => [
  click('media-upload', label),
  save(
    'media-confirm-upload',
    'guideReviewUpload',
    rule(/^\/v1\/admin\/media$/, 'POST', { status: kind }),
  ),
];
const reviewPrice: GuideStep = {
  target: 'trip-price-review-action',
  label: 'catalogReviewPrices',
  advanceOnTarget: 'trip-price-save',
};
const confirmPrice = save(
  'trip-price-save',
  'savePrices',
  rule(tripPrices, 'PUT'),
);
const chooseMedia: GuideStep = {
  target: 'media-picker-done',
  label: 'guideConfirmMediaSelection',
  advanceOnTarget: 'editor-save',
};
const categoryName = 'collections';
const requestName = 'requests';
const tripName = 'trips';
const priceName = 'prices';
const scheduleName = 'schedule';
const packageName = 'packages';
const mediaName = 'media';
const translationName = 'translations';
const websiteName = 'website';

export const guideCatalog: GuideDefinition[] = [
  guide(
    'view-new-requests',
    'guideViewNewRequests',
    requestName,
    '/requests?status=all',
    'requests',
    [
      click('request-filter-new', 'guideShowNewRequests'),
      read('request-filter-new', 'guideReadNewRequests'),
    ],
    ['req_new'],
  ),
  guide(
    'whatsapp-customer',
    'guideWhatsAppCustomer',
    requestName,
    requests,
    'requests',
    [
      openRequest,
      click('request-whatsapp', 'guideOpenWhatsApp', requestEditor),
    ],
    ['whatsapp'],
  ),
  guide(
    'call-customer',
    'guideCallCustomer',
    requestName,
    requests,
    'requests',
    [openRequest, click('request-call', 'guideOpenDialer', requestEditor)],
    ['phone'],
  ),
  guide(
    'confirm-request',
    'guideConfirmRequest',
    requestName,
    requests,
    'requests',
    [
      openRequest,
      requestMenu,
      save(
        'request-status-confirmed',
        'requestConfirm',
        rule(requestPatch, 'PATCH', { status: 'confirmed' }),
      ),
    ],
    ['req_confirmed'],
  ),
  guide(
    'cancel-request',
    'guideCancelRequest',
    requestName,
    requests,
    'requests',
    [
      openRequest,
      requestMenu,
      click('request-cancel', 'cancelRequestAction'),
      save(
        'request-cancel-confirm',
        'cancelRequestAction',
        rule(requestPatch, 'PATCH', { status: 'cancelled' }),
      ),
    ],
    ['req_cancelled'],
  ),
  guide(
    'note-request',
    'guideNoteRequest',
    requestName,
    requests,
    'requests',
    [
      openRequest,
      change('request-note', 'guideWriteNote'),
      save(
        'request-note-save',
        'saveNote',
        rule(requestPatch, 'PATCH', { field: 'internalNote' }),
      ),
    ],
    ['saveNote'],
  ),
  guide(
    'complete-request',
    'guideCompleteRequest',
    requestName,
    '/requests?status=confirmed',
    'requests',
    [
      openRequest,
      save(
        'request-mark-completed',
        'requestMarkCompleted',
        rule(requestPatch, 'PATCH', { status: 'completed' }),
      ),
    ],
    ['req_completed'],
  ),
  guide(
    'email-customer',
    'guideEmailCustomer',
    requestName,
    requests,
    'requests',
    [openRequest, click('request-email', 'guideOpenEmail', requestEditor)],
    ['email'],
  ),

  guide(
    'add-trip',
    'guideAddTrip',
    tripName,
    trips,
    'content',
    [
      click('trip-create', 'newTrip'),
      save(
        'wizard-basics',
        'guideFillTripBasics',
        rule(/^\/v1\/admin\/trips$/, 'POST'),
      ),
    ],
    ['draft', 'newTrip'],
  ),
  guide(
    'edit-trip',
    'guideEditTrip',
    tripName,
    trips,
    'content',
    [
      openTrip,
      basics,
      change('editor-basics', 'guideEditTripBasics'),
      tripSave(tripBasics),
    ],
    ['title', 'summary'],
  ),
  guide(
    'duplicate-trip',
    'guideDuplicateTrip',
    tripName,
    trips,
    'content',
    [
      click('trip-row-menu', 'guideChooseTripMenu'),
      save(
        'trip-duplicate',
        'duplicate',
        rule(/^\/v1\/admin\/trips\/[^/]+\/duplicate$/, 'POST'),
      ),
    ],
    ['duplicate'],
  ),
  guide(
    'publish-trip',
    'guidePublishTrip',
    tripName,
    '/trips?status=draft',
    'publish',
    [
      click('trip-publish', 'guideChooseDraftTrip'),
      save('trip-publish-confirm', 'publish', rule(tripPublish, 'POST')),
    ],
    ['published'],
  ),
  guide(
    'hide-trip',
    'guideHideTrip',
    tripName,
    '/trips?status=published',
    'publish',
    [
      click('trip-hide', 'catalogHideTrip'),
      save('trip-hide-confirm', 'catalogHideTrip', rule(tripHide, 'POST')),
    ],
    ['unpublish'],
  ),
  guide(
    'restore-hidden-trip',
    'guideRestoreHiddenTrip',
    tripName,
    '/trips?status=draft',
    'publish',
    [
      click('trip-publish', 'guideChooseHiddenTrip'),
      save('trip-publish-confirm', 'publish', rule(tripPublish, 'POST')),
    ],
    ['draft', 'published'],
  ),
  guide(
    'restore-archived-trip',
    'guideRestoreArchivedTrip',
    tripName,
    '/trips?status=archived',
    'publish',
    [
      click('trip-row-menu', 'guideChooseTripMenu'),
      save(
        'trip-unarchive',
        'unarchive',
        rule(/^\/v1\/admin\/trips\/[^/]+\/unarchive$/, 'POST'),
      ),
    ],
    ['archived'],
  ),
  guide(
    'change-trip-description',
    'guideChangeTripDescription',
    tripName,
    trips,
    'content',
    [
      openTrip,
      basics,
      change('trip-description', 'description'),
      tripSave(tripBasics, 'PATCH', 'description'),
    ],
    ['description', 'summary'],
  ),
  guide(
    'change-trip-inclusions',
    'guideChangeTripInclusions',
    tripName,
    trips,
    'content',
    [
      openTrip,
      basics,
      save(
        'editor-included',
        'guideEditInclusions',
        rule(/^\/v1\/admin\/trips\/[^/]+\/items$/, 'PUT'),
      ),
    ],
    ['tripTaskInformation'],
  ),

  guide(
    'change-trip-price',
    'guideChangeTripPrice',
    priceName,
    trips,
    'prices',
    [
      click('trip-quick-price', 'guideChooseTripPrice'),
      change('trip-price-main', 'guideFillPrice'),
      reviewPrice,
      confirmPrice,
    ],
    ['mainPrice', 'savePrices'],
  ),
  guide(
    'change-adult-child-prices',
    'guideChangeAdultChildPrices',
    priceName,
    '/trips?format=group',
    'prices',
    [
      click('trip-quick-price', 'guideChooseTripPrice'),
      change('trip-price-dialog', 'guideFillAdultChildPrices'),
      reviewPrice,
      confirmPrice,
    ],
    ['childPrice', 'mainPrice'],
  ),
  guide(
    'change-private-price',
    'guideChangePrivatePrice',
    priceName,
    '/trips?format=both',
    'prices',
    [
      openTrip,
      prices,
      save(
        'trip-private-price',
        'guideEnterPrivatePrice',
        rule(tripBasics, 'PATCH', { field: 'privateSurchargePct' }),
      ),
    ],
    ['privatePrice', 'privateSupplement'],
  ),
  guide(
    'change-private-trip-price',
    'guideChangePrivateOnlyPrice',
    priceName,
    '/trips?format=private',
    'prices',
    [
      click('trip-quick-price', 'guideChooseTripPrice'),
      change('trip-price-main', 'guideFillPrice'),
      reviewPrice,
      confirmPrice,
    ],
    ['privatePrice', 'privateOnly'],
  ),
  guide(
    'bulk-prices',
    'guideBulkPrices',
    priceName,
    trips,
    'prices',
    [
      click('trip-bulk-open', 'bulk'),
      {
        target: 'trip-bulk-select',
        label: 'guideChooseBulkChanges',
        advanceOnTarget: 'trip-bulk-apply',
      },
      save(
        'trip-bulk-apply',
        'guideApplyBulkPrices',
        rule(/^\/v1\/admin\/prices\/bulk\/apply$/, 'POST'),
      ),
    ],
    ['catalogBulkSelectItems'],
  ),

  guide(
    'trip-days',
    'guideTripDays',
    scheduleName,
    trips,
    'content',
    [
      openTrip,
      schedule,
      save(
        'trip-operating-days',
        'guideChooseOperatingDays',
        rule(tripSchedule, 'PATCH', { field: 'runDays' }),
      ),
    ],
    ['days', 'everyDay'],
  ),
  guide(
    'trip-departure',
    'guideTripDeparture',
    scheduleName,
    trips,
    'content',
    [
      openTrip,
      schedule,
      change('trip-departure', 'guideChooseDeparture'),
      tripSave(tripSchedule, 'PATCH', 'departureLabel'),
    ],
    ['tripTaskSchedule'],
  ),
  guide(
    'trip-duration',
    'guideTripDuration',
    scheduleName,
    trips,
    'content',
    [
      openTrip,
      schedule,
      change('trip-duration', 'guideChooseDuration'),
      tripSave(tripSchedule, 'PATCH', 'daysCount'),
    ],
    ['duration'],
  ),
  guide(
    'trip-availability',
    'guideTripAvailability',
    scheduleName,
    trips,
    'content',
    [
      openTrip,
      schedule,
      save(
        'trip-availability',
        'guideChooseAvailability',
        rule(tripSchedule, 'PATCH', { field: 'onRequest' }),
      ),
    ],
    ['onRequest'],
  ),

  guide(
    'create-package',
    'guideCreatePackage',
    packageName,
    packages,
    'content',
    [
      click('package-create', 'newPackage'),
      save(
        'create-form',
        'guideFillPackageBasics',
        rule(/^\/v1\/admin\/packages$/, 'POST'),
      ),
    ],
    ['newPackage'],
  ),
  guide(
    'package-add-trip',
    'guidePackageAddTrip',
    packageName,
    packages + '&status=draft',
    'content',
    [
      openPackage,
      save(
        'package-add-activity',
        'guidePickPackageTrip',
        rule(packagePatch, 'PATCH', { field: 'parts' }),
      ),
    ],
    ['addTrip', 'itinerary'],
  ),
  guide(
    'package-reorder',
    'guidePackageReorder',
    packageName,
    packages + '&status=draft',
    'content',
    [
      openPackage,
      save(
        'package-activity-order',
        'guideReorderActivities',
        rule(packagePatch, 'PATCH', { field: 'parts' }),
      ),
    ],
    ['moveUp', 'moveDown'],
  ),
  guide(
    'package-price',
    'guidePackagePrice',
    packageName,
    packages,
    'prices',
    [
      openPackage,
      save('package-price', 'guideChoosePackagePrice', [
        rule(tripPrices, 'PUT'),
        rule(/^\/v1\/admin\/packages\/[^/]+\/prices$/, 'DELETE'),
      ]),
    ],
    ['mainPrice', 'privatePrice'],
  ),
  guide(
    'publish-package',
    'guidePublishPackage',
    packageName,
    packages + '&status=draft',
    'publish',
    [
      openPackage,
      click('package-publish', 'changeStatus', packageEditor),
      click('status-publish', 'publish'),
      save('status-publish-confirm', 'publish', rule(tripPublish, 'POST')),
    ],
    ['published'],
  ),
  guide(
    'hide-package',
    'guideHidePackage',
    packageName,
    packages + '&status=published',
    'publish',
    [
      openPackage,
      click('package-publish', 'changeStatus', packageEditor),
      click('status-unpublish', 'unpublish'),
      save('status-unpublish-confirm', 'unpublish', rule(tripHide, 'POST')),
    ],
    ['unpublish'],
  ),

  guide(
    'upload-photo',
    'guideUploadPhoto',
    mediaName,
    media,
    'content',
    upload('guideChoosePhotoFile', 'image'),
    ['upload', 'image'],
  ),
  guide(
    'upload-video',
    'guideUploadVideo',
    mediaName,
    media,
    'content',
    upload('guideChooseVideoFile', 'video'),
    ['upload', 'video'],
  ),
  guide(
    'trip-cover',
    'guideTripCover',
    mediaName,
    tripPhotos,
    'content',
    [
      openPhotoTab,
      click('trip-cover-pick', 'guidePickTripCover', tripEditor),
      chooseMedia,
      tripSave(tripMedia, 'PUT'),
    ],
    ['replace', 'image'],
  ),
  guide(
    'trip-gallery',
    'guideTripGallery',
    mediaName,
    tripPhotos,
    'content',
    [
      openPhotoTab,
      click('trip-gallery-add', 'guidePickTripGallery', tripEditor),
      chooseMedia,
      tripSave(tripMedia, 'PUT'),
    ],
    ['gallery', 'image'],
  ),
  guide(
    'remove-trip-photo',
    'guideRemoveTripPhoto',
    mediaName,
    tripPhotos,
    'content',
    [
      openPhotoTab,
      click('trip-gallery-menu', 'guideRemoveGalleryPhoto', tripEditor),
      click('trip-gallery-remove', 'remove'),
      tripSave(tripMedia, 'PUT'),
    ],
    ['gallery', 'remove'],
  ),
  guide(
    'archive-image',
    'guideArchiveImage',
    mediaName,
    '/media?type=image&usage=unused',
    'content',
    [
      click('media-open', 'guideChooseUnusedImage'),
      click('media-menu', 'moreActions', mediaEditor),
      click('media-archive', 'archive'),
      save(
        'media-archive-confirm',
        'archive',
        rule(/^\/v1\/admin\/media\/[^/]+$/, 'DELETE'),
      ),
    ],
    ['archive', 'image'],
  ),
  guide(
    'trip-video',
    'guideTripVideo',
    mediaName,
    tripPhotos,
    'content',
    [
      openPhotoTab,
      click('trip-video-add', 'guidePickTripVideo', tripEditor),
      chooseMedia,
      tripSave(tripMedia, 'PUT'),
    ],
    ['video'],
  ),
  guide(
    'trip-story-media',
    'guideTripStoryMedia',
    mediaName,
    trips,
    'content',
    [
      openTrip,
      story,
      save(
        'editor-story',
        'guideEditStoryMedia',
        rule(/^\/v1\/admin\/trips\/[^/]+\/story$/, 'PATCH'),
      ),
    ],
    ['tripTaskItinerary', 'image', 'video'],
  ),

  guide(
    'add-category',
    'guideAddCategory',
    categoryName,
    categories,
    'content',
    [
      click('category-create', 'handoffNewCategory'),
      save(
        'create-form',
        'guideFillCategoryBasics',
        rule(/^\/v1\/admin\/collections$/, 'POST'),
      ),
    ],
    ['handoffCreateCategory'],
  ),
  guide(
    'edit-category',
    'guideEditCategory',
    categoryName,
    categories,
    'content',
    [
      openCategory,
      change('editor-basics', 'guideEditCategoryBasics'),
      tripSave(/^\/v1\/admin\/collections\/[^/]+$/),
    ],
    ['handoffEditCategory'],
  ),
  guide(
    'move-trip-category',
    'guideMoveTripCategory',
    categoryName,
    trips,
    'content',
    [
      openTrip,
      basics,
      change('trip-category', 'catalogCategory'),
      tripSave(tripBasics, 'PATCH', 'collectionId'),
    ],
    ['catalogCategory'],
  ),
  guide(
    'reorder-categories',
    'guideReorderCategories',
    categoryName,
    categories,
    'publish',
    [
      save(
        'category-order',
        'guideArrangeCategories',
        rule(/^\/v1\/admin\/collections\/reorder$/, 'POST'),
      ),
    ],
    ['moveUp', 'moveDown'],
  ),

  guide(
    'edit-translation',
    'guideEditTranslation',
    translationName,
    translations,
    'translations',
    [
      save(
        'translation-text',
        'guideWriteTranslation',
        rule(translationReview, 'POST'),
      ),
    ],
    ['language', 'translations'],
  ),
  guide(
    'missing-translations',
    'guideMissingTranslations',
    translationName,
    translations + '?state=missing',
    'translations',
    [read('translation-results', 'guideReadMissingTranslations')],
    ['handoffTranslationMissing'],
  ),
  guide(
    'update-translation',
    'guideUpdateTranslation',
    translationName,
    translations + '?state=stale',
    'translations',
    [
      save(
        'translation-text',
        'guideWriteTranslation',
        rule(translationReview, 'POST'),
      ),
    ],
    ['handoffTranslationSourceChanged'],
  ),
  guide(
    'dashboard-language',
    'guideDashboardLanguage',
    translationName,
    '/',
    undefined,
    [
      click('account-menu', 'accountMenu'),
      click('interface-language-option', 'guideChooseDashboardLanguage'),
    ],
    ['language', 'account'],
  ),

  guide(
    'company-info',
    'guideCompanyInfo',
    websiteName,
    '/settings#section-business',
    'settings',
    [
      change('settings-business', 'guideEditCompanyInfo'),
      save(
        'editor-save',
        'editSaveChanges',
        rule(settingsPut, 'PUT', { field: 'legal_entity' }),
      ),
    ],
    ['officeAddress', 'openingHours', 'legalName'],
  ),
  guide(
    'company-phone',
    'guideCompanyPhone',
    websiteName,
    contact,
    'settings',
    [
      change('settings-phone', 'phone'),
      save(
        'editor-save',
        'editSaveChanges',
        rule(settingsPut, 'PUT', { field: 'contacts' }),
      ),
    ],
    ['phone', 'websiteContact'],
  ),
  guide(
    'company-whatsapp',
    'guideCompanyWhatsApp',
    websiteName,
    contact,
    'settings',
    [
      change('settings-whatsapp', 'whatsappMain'),
      save(
        'editor-save',
        'editSaveChanges',
        rule(settingsPut, 'PUT', { field: 'contacts' }),
      ),
    ],
    ['whatsappMain', 'websiteContact'],
  ),
  guide(
    'homepage-content',
    'guideHomepageContent',
    websiteName,
    '/website?tab=sections',
    'content',
    [
      {
        target: 'homepage-private',
        label: 'guideEditHomepageSection',
        advanceOnTarget: 'homepage-save',
      },
      save(
        'homepage-save',
        'saveDraft',
        rule(homepagePut, 'PUT', { publish: false }),
      ),
    ],
    ['websiteSections', 'saveDraft'],
  ),
  guide(
    'publish-homepage',
    'guidePublishHomepage',
    websiteName,
    '/website?tab=sections',
    'publish',
    [
      save(
        'homepage-publish',
        'publishChanges',
        rule(homepagePut, 'PUT', { publish: true }),
      ),
    ],
    ['websiteSections', 'publish'],
  ),
  guide(
    'hero-reorder',
    'guideHeroReorder',
    websiteName,
    '/website?tab=slides',
    'heroLive',
    [
      save(
        'hero-order',
        'guideArrangeSlides',
        rule(/^\/v1\/admin\/hero-slides\/reorder$/, 'POST'),
      ),
    ],
    ['websiteSlides', 'moveUp', 'moveDown'],
  ),
  guide(
    'live-website',
    'guideLiveWebsite',
    websiteName,
    '/',
    undefined,
    [click('overview-live-website', 'openWebsite')],
    ['preview', 'openWebsite'],
  ),
];
