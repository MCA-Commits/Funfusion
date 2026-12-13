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
assert(comment.isUserCreated === true, 'Newly created comment should mark ownership');

const updatedBlog = store.updateBlog(createdBlog.id, {
  title: 'Updated Noir Essay',
  category: 'Movies',
  subCategory: 'Deep Dive',
  excerpt: 'Updated summary.',
  content: 'Edited para 1.\n\nEdited para 2.\n\nEdited para 3.',
  releaseYear: 2023
});
assert(updatedBlog && updatedBlog.title === 'Updated Noir Essay' && updatedBlog.content.length === 3, 'Should update own blog cleanly');

const updatedRev = store.updateReview(createdReview.id, {
  mediaTitle: 'The Batman',
  mediaType: 'Movies',
  releaseYear: 2022,
  rating: 4,
  headline: 'Edited noir verdict',
  body: 'Updated detailed review text.',
  containsSpoiler: false
});
assert(updatedRev && updatedRev.rating === 4 && updatedRev.headline === 'Edited noir verdict', 'Should update own review cleanly');

const deletedCommentOk = store.deleteBlogComment(createdBlog.id, comment.id);
assert(deletedCommentOk === true && store.getBlogById(createdBlog.id).comments.length === 0, 'Should delete own blog comment');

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

// Test 9: Reset restores defaults
store.resetAll();
assert(store.getFilteredBlogs().length === seedData.blogs.length, 'Reset should restore blog count');
assert(store.getFilteredReviews().length === seedData.reviews.length, 'Reset should restore review count');

console.log('All Blogs & Reviews module tests passed!');
