'use strict';

const assert = require('assert');
const seedData = require('../src/data/seedData.js');
const { createStore } = require('../src/core/store.js');
const renderers = require('../src/components/renderers.js');

// Test 1: Store initialization and filtering
const store = createStore({ initialData: seedData, storageKey: 'test_key' });
const initialBlogs = store.getFilteredBlogs();
const initialReviews = store.getFilteredReviews();
assert(initialBlogs.length === seedData.blogs.length, 'Should load all seed blogs');
assert(initialReviews.length === seedData.reviews.length, 'Should load all seed reviews');

// Test 2: Category filtering
store.setUi({ categoryFilter: 'Movies' });
assert(
  store.getFilteredBlogs().every((b) => b.category === 'Movies'),
  'All filtered blogs should belong to Movies'
);
assert(
  store.getFilteredReviews().every((r) => r.mediaType === 'Movies'),
  'All filtered reviews should belong to Movies'
);
store.setUi({ categoryFilter: 'All' });

// Test 3: Adding a review & helpful upvote toggle
const createdReview = store.addReview({
  mediaTitle: 'The Batman',
  mediaType: 'Movies',
  releaseYear: 2022,
  rating: 5,
  headline: 'Moody noir perfection',
  body: 'Incredible score and detective focus.',
  pros: ['Cinematography', 'Score'],
  cons: ['Long runtime'],
  reviewerName: 'Tester',
  reviewerType: 'Audience',
  containsSpoiler: true
});
assert(createdReview && createdReview.id, 'Created review should have an ID');
assert(store.getFilteredReviews().length === seedData.reviews.length + 1, 'Review count should increase');

store.toggleHelpful(createdReview.id);
assert(store.isHelpfulVoted(createdReview.id) === true, 'Helpful vote should be active');
assert(
  store.getFilteredReviews().find((r) => r.id === createdReview.id).helpfulCount === 1,
  'Helpful count should increment'
);

store.toggleHelpful(createdReview.id);
assert(store.isHelpfulVoted(createdReview.id) === false, 'Helpful vote should toggle off');

// Spoiler reveal state & deletion
assert(store.isSpoilerRevealed(createdReview.id) === false, 'Spoiler should start hidden');
store.revealSpoiler(createdReview.id);
assert(store.isSpoilerRevealed(createdReview.id) === true, 'Spoiler should reveal on toggle');

// Test 4: Adding a blog, bookmarking, commenting, and deleting
const createdBlog = store.addBlog({
  title: 'Test Essay on Noir Lighting',
  category: 'Movies',
  subCategory: 'Analysis',
  excerpt: 'Exploring shadows in cinema.',
  content: 'Paragraph one.\n\nParagraph two.',
  tags: ['Noir', 'Lighting'],
  author: 'Unit Tester',
  readTime: '2 min read'
});
assert(createdBlog && createdBlog.content.length === 2, 'Should split paragraphs cleanly');

store.toggleBookmark(createdBlog.id);
assert(store.isBookmarked(createdBlog.id) === true, 'Blog should be bookmarked');

const comment = store.addBlogComment(createdBlog.id, 'Reader', 'Great breakdown!');
assert(comment && comment.text === 'Great breakdown!', 'Comment should be added');

store.deleteBlog(createdBlog.id);
assert(store.getBlogById(createdBlog.id) === null, 'Deleted blog should be removed');
assert(store.isBookmarked(createdBlog.id) === false, 'Deleted blog bookmark should be cleaned up');

store.deleteReview(createdReview.id);
assert(store.getFilteredReviews().length === seedData.reviews.length, 'Deleted review should be removed');

// Test 5: Validation guards & releaseYear clamping
assert(store.addReview({ mediaTitle: '   ', headline: 'x', body: 'y' }) === null, 'Blank mediaTitle must be rejected');
assert(store.addBlog({ title: '', excerpt: 'x', content: 'y' }) === null, 'Blank blog title must be rejected');
const clampedReview = store.addReview({
  mediaTitle: 'Metropolis',
  mediaType: 'Movies',
  releaseYear: 1800,
  rating: 9,
  headline: 'Classic',
  body: 'Silent sci-fi pioneer.'
});
assert(clampedReview.releaseYear === 1900, 'Out-of-range releaseYear should clamp to 1900');
assert(clampedReview.rating === 5, 'Out-of-range rating should clamp to 5');

// Test 6: Search, rating filter, reviewer type filter & sorting
store.setUi({ ratingFilter: '5', reviewerTypeFilter: 'Critic' });
assert(
  store.getFilteredReviews().every((r) => r.rating === 5 && r.reviewerType === 'Critic'),
  'Rating and reviewer filters must combine cleanly'
);
store.setUi({ ratingFilter: 'All', reviewerTypeFilter: 'All', searchQuery: 'Dune' });
assert(store.getFilteredBlogs().length >= 1, 'Search should match Dune blog');
assert(store.getFilteredReviews().length >= 1, 'Search should match Dune review');
store.setUi({ searchQuery: '' });

// Test 7: Partial/corrupted localStorage normalization
const originalWindow = global.window;
global.window = {
  localStorage: {
    getItem: () => JSON.stringify({ blogs: [], reviews: [] }),
    setItem: () => {}
  }
};
const recoveredStore = createStore({ initialData: seedData, storageKey: 'corrupt_key' });
const recoveredState = recoveredStore.getState();
assert(Array.isArray(recoveredState.persisted.bookmarkedBlogIds), 'bookmarkedBlogIds must normalize to array');
assert(Array.isArray(recoveredState.persisted.helpfulReviewIds), 'helpfulReviewIds must normalize to array');
assert(Array.isArray(recoveredState.persisted.likedBlogIds), 'likedBlogIds must normalize to array');
global.window = originalWindow;

// Test 8: XSS escaping & prefilled review modal in renderers
const escaped = renderers.escapeHtml('<script>alert("xss")</script>');
assert(!escaped.includes('<script>'), 'escapeHtml must neutralize script tags');

const prefilledModal = renderers.renderWriteReviewModal({
  mediaTitle: 'Severance (Season 2)',
  mediaType: 'TV Shows',
  releaseYear: 2025,
  reviewerName: 'Alex'
});
assert(prefilledModal.includes('value="Severance (Season 2)"'), 'Should prefill mediaTitle');
assert(prefilledModal.includes('value="TV Shows" selected'), 'Should preselect mediaType');
assert(prefilledModal.includes('value="2025"'), 'Should prefill releaseYear');
assert(prefilledModal.includes('value="Alex"'), 'Should prefill reviewerName');

// Test 9: Blog likes, popular sort, tag/subcategory filters, edit blog & comment deletion
store.resetAll();
const editableBlog = store.addBlog({
  title: 'Original Essay Title',
  category: 'Movies',
  subCategory: 'Deep Dive',
  subject: 'Dune: Part Two',
  excerpt: 'Initial excerpt.',
  content: 'First paragraph.\n\nSecond paragraph.',
  tags: ['Sci-Fi', 'Soundscape'],
  author: 'Editor One'
});
assert(editableBlog && editableBlog.likeCount === 0, 'New blog should initialize likeCount to 0');

store.toggleBlogLike(editableBlog.id);
assert(store.isBlogLiked(editableBlog.id) === true, 'Blog like should toggle on');
assert(store.getBlogById(editableBlog.id).likeCount === 1, 'Blog likeCount should increment');

store.setUi({ sortBy: 'popular' });
assert(store.getFilteredBlogs()[0].id === editableBlog.id, 'Popular sort should rank liked blog first');
store.setUi({ sortBy: 'latest' });

const updatedBlog = store.updateBlog(editableBlog.id, {
  title: 'Updated Essay Title',
  category: 'TV Shows',
  subCategory: 'Analysis',
  subject: 'Severance',
  excerpt: 'Updated excerpt.',
  content: 'Updated single paragraph.',
  tags: ['Mystery', 'Design'],
  author: 'Editor Two'
});
assert(updatedBlog && updatedBlog.title === 'Updated Essay Title', 'updateBlog should update title');
assert(updatedBlog.category === 'TV Shows', 'updateBlog should update category');
assert(Boolean(updatedBlog.updatedAt), 'updateBlog should record updatedAt');

store.setUi({ subCategoryFilter: 'Analysis', tagFilter: 'Mystery' });
assert(
  store.getFilteredBlogs().some((b) => b.id === editableBlog.id),
  'subCategoryFilter and tagFilter should match updated blog'
);
store.setUi({ subCategoryFilter: 'All', tagFilter: 'All' });

const userComment = store.addBlogComment(editableBlog.id, 'Commenter', 'Nice edit!');
assert(userComment && userComment.isUserCreated === true, 'New comment should be marked isUserCreated');
store.deleteBlogComment(editableBlog.id, userComment.id);
assert(store.getBlogById(editableBlog.id).comments.length === 0, 'deleteBlogComment should remove comment');

// Test 10: Edit review, spoilerFreeOnly filter & extended stats
const editableReview = store.addReview({
  mediaTitle: 'Test Show',
  mediaType: 'TV Shows',
  releaseYear: 2025,
  rating: 3,
  headline: 'Initial headline',
  body: 'Initial body',
  pros: ['Acting'],
  cons: ['Pacing'],
  reviewerName: 'Reviewer A',
  reviewerType: 'Audience',
  containsSpoiler: true
});
const updatedReview = store.updateReview(editableReview.id, {
  mediaTitle: 'Test Show S2',
  mediaType: 'TV Shows',
  releaseYear: 2026,
  rating: 5,
  headline: 'Updated headline',
  body: 'Updated body',
  pros: ['Acting', 'Finale'],
  cons: [],
  reviewerName: 'Reviewer A',
  reviewerType: 'Critic',
  containsSpoiler: true
});
assert(updatedReview && updatedReview.rating === 5, 'updateReview should update rating');
assert(Boolean(updatedReview.updatedAt), 'updateReview should set updatedAt');

store.setUi({ spoilerFreeOnly: true });
assert(
  store.getFilteredReviews().every((r) => !r.containsSpoiler),
  'spoilerFreeOnly should exclude spoiler-marked reviews'
);
store.setUi({ spoilerFreeOnly: false });

const extStats = store.getReviewStats();
assert(extStats.criticAverage !== null && extStats.audienceAverage !== null, 'Stats should compute critic and audience averages');
assert(extStats.spoilerCount >= 1, 'Stats should count spoiler reviews');
assert(store.getAllTags().length >= 3, 'getAllTags should collect unique tags');

const related = store.getRelatedForBlog('blog-dune-soundscape');
assert(related && Array.isArray(related.blogs) && Array.isArray(related.reviews), 'getRelatedForBlog should return blogs and reviews');
assert(related.reviews.some((r) => r.mediaTitle.includes('Dune')), 'Related reviews for Dune blog should include Dune review');

// Test 11: Renderer output checks for new UI controls
const editReviewModalHtml = renderers.renderWriteReviewModal(updatedReview, 'DefaultUser');
assert(editReviewModalHtml.includes('Edit Your Review'), 'Edit review modal should show Edit title');
assert(editReviewModalHtml.includes('data-role="star-picker"'), 'Review modal should render interactive star picker');

const editBlogModalHtml = renderers.renderWriteBlogModal(updatedBlog, 'DefaultUser');
assert(editBlogModalHtml.includes('Edit Editorial Blog'), 'Edit blog modal should show Edit title');
assert(editBlogModalHtml.includes('data-role="blog-read-preview"'), 'Blog modal should render read-time preview');

const readBlogModalHtml = renderers.renderReadBlogModal(
  store.getBlogById('blog-dune-soundscape'),
  false,
  false,
  related,
  'SignedInUser'
);
assert(readBlogModalHtml.includes('data-role="read-progress-bar"'), 'Article modal should include reading progress bar');
assert(readBlogModalHtml.includes('Continue Exploring'), 'Article modal should include related items');
assert(readBlogModalHtml.includes('value="SignedInUser"'), 'Comment box should pre-fill defaultAuthor');

// Test 12: Comment likes, title leaderboard, adjacent blogs, known titles, drafts & snapshot export/import
const commentTargetBlog = store.getBlogById('blog-dune-soundscape');
const firstComment = commentTargetBlog.comments[0];
store.toggleBlogCommentLike(commentTargetBlog.id, firstComment.id);
assert(store.isCommentLiked(firstComment.id) === true, 'Comment like should toggle on');
assert(store.getBlogById(commentTargetBlog.id).comments[0].likeCount === 1, 'Comment likeCount should increment');
store.toggleBlogCommentLike(commentTargetBlog.id, firstComment.id);
assert(store.isCommentLiked(firstComment.id) === false, 'Comment like should toggle off');

const leaderboard = store.getTitleLeaderboard();
assert(leaderboard.length >= 1 && leaderboard[0].average >= 1, 'getTitleLeaderboard should aggregate rated titles');

const adjacent = store.getAdjacentBlogs(store.getFilteredBlogs()[0].id);
assert(adjacent.prevBlog === null && adjacent.nextBlog !== null, 'First blog should have nextBlog and no prevBlog');

assert(store.getKnownMediaTitles().includes('Dune: Part Two'), 'getKnownMediaTitles should include seed titles');

// Drafts with mock localStorage
const memStorage = new Map();
global.window = {
  localStorage: {
    getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => memStorage.set(k, String(v))
  }
};
const draftStore = createStore({ initialData: seedData, storageKey: 'draft_test_key' });
draftStore.saveDraft('review', { mediaTitle: 'Blade Runner 2049', rating: '5' });
assert(draftStore.getDraft('review').mediaTitle === 'Blade Runner 2049', 'Draft should save and restore');
const draftModalHtml = renderers.renderWriteReviewModal(null, 'User', {
  draft: draftStore.getDraft('review'),
  knownTitles: draftStore.getKnownMediaTitles()
});
assert(draftModalHtml.includes('Saved draft restored automatically'), 'Review modal should render draft banner');
assert(draftModalHtml.includes('data-action="append-chip"'), 'Review modal should render pros/cons suggestion chips');
draftStore.clearDraft('review');
assert(draftStore.getDraft('review') === null, 'clearDraft should remove saved draft');

const snapshot = draftStore.exportSnapshot();
assert(snapshot && snapshot.version === 1 && Array.isArray(snapshot.data.blogs), 'exportSnapshot should produce versioned backup');
const badImport = draftStore.importSnapshot('{not-json');
assert(badImport.ok === false, 'importSnapshot must reject invalid JSON');
const goodImport = draftStore.importSnapshot(JSON.stringify(snapshot));
assert(goodImport.ok === true && goodImport.blogsCount === seedData.blogs.length, 'importSnapshot should restore exported data');
global.window = originalWindow;

// Renderer checks for font controls & adjacent article navigation
const enhancedReadHtml = renderers.renderReadBlogModal(
  store.getBlogById('blog-dune-soundscape'),
  false,
  false,
  related,
  'SignedInUser',
  { fontSize: 'lg', adjacent: adjacent, isCommentLiked: store.isCommentLiked }
);
assert(enhancedReadHtml.includes('br-article-content--lg'), 'Article modal should apply requested font size class');
assert(enhancedReadHtml.includes('Next Essay →'), 'Article modal should render next essay navigation');

const reviewsSectionHtml = renderers.renderReviewsSection(
  store.getFilteredReviews(),
  store.getReviewStats(),
  store,
  store.getState().ui,
  true
);
assert(reviewsSectionHtml.includes('Top Rated Titles:'), 'Reviews section should render Top Rated Titles leaderboard');

// Test 13: Reset restores defaults
store.resetAll();
assert(store.getFilteredBlogs().length === seedData.blogs.length, 'Reset should restore blog count');
assert(store.getFilteredReviews().length === seedData.reviews.length, 'Reset should restore review count');

console.log('All Blogs & Reviews module tests passed!');
