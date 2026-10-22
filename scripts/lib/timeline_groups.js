'use strict';

module.exports = function groupTimeline(posts, yearFor = value => String(new Date(value).getUTCFullYear())) {
  const entries = posts?.toArray ? posts.toArray() : Array.from(posts || []);
  const ordered = entries.filter(post => Number.isFinite(new Date(post.date).getTime()))
    .sort((left, right) => new Date(right.date) - new Date(left.date));
  const groups = [];
  for (const post of ordered) {
    const year = yearFor(post.date);
    let group = groups[groups.length - 1];
    if (!group || group.year !== year) groups.push(group = { year, posts: [] });
    group.posts.push(post);
  }
  return groups;
};
