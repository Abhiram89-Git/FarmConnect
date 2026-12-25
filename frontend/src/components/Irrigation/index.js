import './index.css'
import { Component } from 'react'
import { FarmContext, VoiceSearch } from '../../Farm'
import { placeName } from '../../placeNames'
import { FaFilter, FaRedo, FaHeart, FaComment, FaShare, FaBookmark } from 'react-icons/fa'

function topicLabels(t) {
  return {
    All: t('All','அனைத்தும்','అన్నీ','सभी'),
    General: t('General','பொது','సాధారణం','सामान्य'),
    'Crop Tips': t('Crop tips','பயிர் குறிப்புகள்','పంట చిట్కాలు','फ़सल सुझाव'),
    Irrigation: t('Irrigation','பாசனம்','నీటిపారుదల','सिंचाई'),
    Equipment: t('Equipment','கருவிகள்','పరికరాలు','उपकरण'),
    'Pest Control': t('Pest control','பூச்சி கட்டுப்பாடு','పురుగుల నియంత్రణ','कीट नियंत्रण'),
    Fertilizer: t('Fertilizer','உரம்','ఎరువు','खाद'),
    Weather: t('Weather','வானிலை','వాతావరణం','मौसम')
  }
}

class FarmSocialFeed extends Component {
  static contextType = FarmContext
  state = {
    posts: [
      {
        id: 1,
        author: 'Rajesh Kumar',
        avatar: '👨‍🌾',
        location: 'Punjab',
        hoursAgo: 2,
        category: 'Crop Tips',
        image: '🌾',
        sample: ['Just harvested organic wheat using sustainable farming methods. The yield increased by 35% this season!',
          'நிலையான விவசாய முறைகளில் பயிரிட்ட இயற்கைக் கோதுமையை அறுவடை செய்தேன். இந்தப் பருவத்தில் மகசூல் 35% அதிகரித்தது!',
          'సుస్థిర వ్యవసాయ పద్ధతుల్లో పండించిన సేంద్రియ గోధుమ పంటను కోశాను. ఈ సీజన్‌లో దిగుబడి 35% పెరిగింది!',
          'टिकाऊ खेती के तरीकों से उगाए जैविक गेहूँ की कटाई की। इस मौसम में उपज 35% बढ़ी!'],
        likes: 324,
        comments: 45,
        reposts: 12,
        liked: false,
        saved: false,
        showComments: false,
        commentText: ''
      },
      {
        id: 2,
        author: 'Priya Singh',
        avatar: '👩‍🌾',
        location: 'Tamil Nadu',
        hoursAgo: 4,
        category: 'Irrigation',
        image: '💧',
        sample: ['Switched to drip irrigation for my vegetable garden. Water usage reduced by 60% and plants are thriving!',
          'என் காய்கறித் தோட்டத்தில் சொட்டு நீர்ப்பாசனத்திற்கு மாறினேன். நீர் பயன்பாடு 60% குறைந்து செடிகள் செழித்து வளர்கின்றன!',
          'నా కూరగాయల తోటలో బిందు సేద్యానికి మారాను. నీటి వాడకం 60% తగ్గింది, మొక్కలు బాగా పెరుగుతున్నాయి!',
          'सब्ज़ियों की क्यारी में ड्रिप सिंचाई अपनाई। पानी का इस्तेमाल 60% कम हुआ और पौधे खूब बढ़ रहे हैं!'],
        likes: 456,
        comments: 78,
        reposts: 34,
        liked: false,
        saved: false,
        showComments: false,
        commentText: ''
      },
      {
        id: 3,
        author: 'Amit Patel',
        avatar: '👨‍🌾',
        location: 'Gujarat',
        hoursAgo: 6,
        category: 'Equipment',
        image: '🚜',
        sample: ['New rotavator makes soil preparation so much easier. Highly recommend for medium-sized farms!',
          'புதிய ரோட்டவேட்டர் மூலம் நிலம் தயாரிப்பது எளிதாகிவிட்டது. நடுத்தரப் பண்ணைகளுக்குப் பரிந்துரைக்கிறேன்!',
          'కొత్త రోటావేటర్‌తో నేలను సిద్ధం చేయడం చాలా సులభమైంది. మధ్యస్థ పొలాలకు ఇది బాగా ఉపయోగపడుతుంది!',
          'नए रोटावेटर से मिट्टी तैयार करना बहुत आसान हो गया। मध्यम आकार के खेतों के लिए इसकी सलाह दूँगा!'],
        likes: 278,
        comments: 32,
        reposts: 8,
        liked: false,
        saved: false,
        showComments: false,
        commentText: ''
      }
    ],
    searchInput: '',
    selectedCategory: 'All',
    newPostContent: '',
    newPostCategory: 'General',
    showNewPost: false,
    uploadedImage: null,
    imagePreview: null
  }

  onFilterChange = (category) => {
    this.setState({ selectedCategory: category, searchInput: '' })
  }

  onClearFilters = () => {
    this.setState({ selectedCategory: 'All', searchInput: '', showNewPost: false })
  }

  handleImageUpload = (event) => {
    const file = event.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        this.setState({
          uploadedImage: file,
          imagePreview: e.target.result
        })
      }
      reader.readAsDataURL(file)
    }
  }

  removeUploadedImage = () => {
    this.setState({
      uploadedImage: null,
      imagePreview: null
    })
  }

  handleCreatePost = () => {
    const { newPostContent, newPostCategory, imagePreview } = this.state
    if (newPostContent.trim() || imagePreview) {
      this.setState(prevState => {
        const newPost = {
          id: prevState.posts.length + 1,
          avatar: '👤',
          category: newPostCategory,
          image: imagePreview || '📸',
          content: newPostContent,
          likes: 0,
          comments: 0,
          reposts: 0,
          liked: false,
          saved: false,
          showComments: false,
          commentText: '',
          isImagePost: !!imagePreview
        }
        return {
          posts: [newPost, ...prevState.posts],
          newPostContent: '',
          showNewPost: false,
          newPostCategory: 'General',
          uploadedImage: null,
          imagePreview: null
        }
      })
    }
  }

  toggleLike = (id) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id
          ? {
              ...post,
              liked: !post.liked,
              likes: post.liked ? post.likes - 1 : post.likes + 1
            }
          : post
      )
      return { posts }
    })
  }

  toggleSave = (id) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id ? { ...post, saved: !post.saved } : post
      )
      return { posts }
    })
  }

  toggleComments = (id) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id ? { ...post, showComments: !post.showComments } : post
      )
      return { posts }
    })
  }

  handleCommentChange = (id, text) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id ? { ...post, commentText: text } : post
      )
      return { posts }
    })
  }

  addComment = (id) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id
          ? {
              ...post,
              comments: post.comments + 1,
              replies: [...(post.replies || []), post.commentText.trim()],
              commentText: ''
            }
          : post
      )
      return { posts }
    })
  }

  toggleRepost = (id) => {
    this.setState(prevState => {
      const posts = prevState.posts.map(post =>
        post.id === id
          ? { ...post, reposts: post.reposts + 1 }
          : post
      )
      return { posts }
    })
  }

  getFilteredPosts = () => {
    const { posts, searchInput, selectedCategory } = this.state
    const { t, lang } = this.context
    const time = new Intl.RelativeTimeFormat(`${lang}-IN`)
    const query = searchInput.trim().toLowerCase()
    return posts.map(post => post.sample ? {
      ...post, content: t(...post.sample), location: placeName(post.location, t),
      timestamp: time.format(-post.hoursAgo, 'hour')
    } : {
      ...post, author: t('You','நீங்கள்','మీరు','आप'),
      location: t('Your Farm','உங்கள் பண்ணை','మీ పొలం','आपका खेत'),
      timestamp: t('now','இப்போது','ఇప్పుడు','अभी')
    }).filter(post => {
      const matchesSearch = [post.author, post.content, ...(post.sample || [])].some(text => text.toLowerCase().includes(query))
      const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory
      return matchesSearch && matchesCategory
    })
  }

  renderPost = (post) => {
    const { t } = this.context
    return (
      <div key={post.id} className='social-post-card'>
        {/* POST HEADER */}
        <div className='post-header'>
          <div className='post-author-info'>
            <span className='post-avatar'>{post.avatar}</span>
            <div className='post-author-details'>
              <h3 className='post-author-name'>{post.author}</h3>
              <div className='post-meta'>
                <span className='post-location'>📍 {post.location}</span>
                <span className='post-time'>⏱️ {post.timestamp}</span>
                <span className='post-category'>{topicLabels(t)[post.category]}</span>
              </div>
            </div>
          </div>
        </div>

        {/* POST IMAGE */}
        <div className='post-image-container'>
          {post.isImagePost ? (
            <img src={post.image} alt={t('Post photo','பதிவின் படம்','పోస్ట్ చిత్రం','पोस्ट की तस्वीर')} className='post-uploaded-image' />
          ) : (
            post.image
          )}
        </div>

        {/* POST CONTENT */}
        <div className='post-content'>
          <p>{post.content}</p>
        </div>

        {/* ENGAGEMENT STATS */}
        <div className='post-stats'>
          <span>❤️ {post.likes} {t('likes','விருப்பங்கள்','ఇష్టాలు','पसंद')}</span>
          <span>💬 {post.comments} {t('comments','கருத்துகள்','వ్యాఖ్యలు','टिप्पणियाँ')}</span>
          <span>🔄 {post.reposts} {t('reposts','மறுபதிவுகள்','రీపోస్టులు','रीपोस्ट')}</span>
        </div>

        {/* ACTIONS */}
        <div className='post-actions'>
          <button 
            className={`action-btn ${post.liked ? 'liked' : ''}`}
            onClick={() => this.toggleLike(post.id)}
          >
            <FaHeart /> <span>{t('Like','விருப்பம்','ఇష్టం','पसंद')}</span>
          </button>
          <button 
            className={`action-btn ${post.showComments ? 'active' : ''}`}
            onClick={() => this.toggleComments(post.id)}
          >
            <FaComment /> <span>{t('Comment','கருத்து','వ్యాఖ్య','टिप्पणी')}</span>
          </button>
          <button 
            className='action-btn'
            onClick={() => this.toggleRepost(post.id)}
          >
            <FaShare /> <span>{t('Repost','மறுபதிவு','రీపోస్ట్','रीपोस्ट')}</span>
          </button>
          <button 
            className={`action-btn ${post.saved ? 'saved' : ''}`}
            onClick={() => this.toggleSave(post.id)}
          >
            <FaBookmark /> <span>{t('Save','சேமி','దాచు','सहेजें')}</span>
          </button>
        </div>

        {/* COMMENTS SECTION */}
        {post.showComments && (
          <div className='comments-section'>
            <div className='comments-input-area'>
              <input
                type='text'
                placeholder={t('Add a comment','கருத்து எழுதுக','వ్యాఖ్య రాయండి','टिप्पणी लिखें')}
                value={post.commentText}
                onChange={(e) => this.handleCommentChange(post.id, e.target.value)}
                className='comment-input'
              />
              <button 
                className='comment-submit-btn'
                disabled={!post.commentText?.trim()}
                onClick={() => this.addComment(post.id)}
              >
                {t('Post','பதிவிடு','పోస్ట్','भेजें')}
              </button>
            </div>
            <div className='comments-list'>
              {post.replies?.map((reply, index) => <div key={index} className='comment-item'>
                <span className='comment-avatar'>👤</span>
                <div className='comment-content'>
                  <p className='comment-author'>{t('You','நீங்கள்','మీరు','आप')}</p>
                  <p className='comment-text'>{reply}</p>
                </div>
              </div>)}
            </div>
          </div>
        )}
      </div>
    )
  }

  render() {
    const { searchInput, selectedCategory, showNewPost, newPostContent, newPostCategory } = this.state
    const filteredPosts = this.getFilteredPosts()
    const { t } = this.context
    const labels = topicLabels(t)
    const categories = Object.keys(labels)
    const share = t('Share your farming experience','உங்கள் விவசாய அனுபவத்தைப் பகிரவும்','మీ వ్యవసాయ అనుభవం పంచుకోండి','अपना खेती का अनुभव साझा करें')

    return (
      <div className='farm-social-container'>
        {/* HEADER */}
        <header className='header'>
          <VoiceSearch label={this.context.t('Search community posts','பதிவுகளைத் தேடு','పోస్టులు వెతకండి','पोस्ट खोजें')} value={searchInput} onChange={value => this.setState({searchInput: value})} />
        </header>

        {/* MAIN CONTENT */}
        <div className='social-main-container'>
          
          {/* SIDEBAR - FILTERS */}
          <aside className='social-sidebar'>
            <div className='filter-card'>
              <h3 className='filter-title'><FaFilter /> {t('Filter posts','பதிவுகளை வடிகட்டு','పోస్టులు ఎంచుకోండి','पोस्ट छाँटें')}</h3>
              <div className='filter-buttons'>
                {categories.map(cat => (
                  <button
                    key={cat}
                    className={`filter-btn ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => this.onFilterChange(cat)}
                  >
                    {labels[cat]}
                  </button>
                ))}
              </div>
              <button className='clear-filters-btn' onClick={this.onClearFilters}>
                <FaRedo /> {t('Clear filters','வடிகட்டிகளை நீக்கு','ఫిల్టర్లు తొలగించండి','फ़िल्टर हटाएँ')}
              </button>
            </div>
          </aside>

          {/* FEED CENTER */}
          <section className='social-feed' aria-label={t('Community feed','சமூகப் பதிவுகள்','సమాజం','समुदाय')}>
            
            {/* CREATE POST */}
            {!showNewPost ? (
              <button
                className='create-post-prompt'
                onClick={() => this.setState({ showNewPost: true })}
              >
                <span className='create-post-avatar'>👤</span>
                <span className='create-post-input'>{share}</span>
              </button>
            ) : (
              <div className='create-post-form'>
                <div className='create-post-header'>
                  <span className='create-post-avatar'>👤</span>
                  <div>
                    <p className='create-post-author'>{t('You','நீங்கள்','మీరు','आप')}</p>
                  </div>
                </div>
                
                {this.state.imagePreview && (
                  <div className='image-preview-container'>
                    <img src={this.state.imagePreview} alt={t('Preview','முன்னோட்டம்','ముందస్తు వీక్షణ','पूर्वावलोकन')} className='image-preview' />
                    <button 
                      className='remove-image-btn'
                      onClick={this.removeUploadedImage}
                    >
                      ✕ {t('Remove','நீக்கு','తొలగించు','हटाएँ')}
                    </button>
                  </div>
                )}

                <textarea
                  value={newPostContent}
                  onChange={(e) => this.setState({ newPostContent: e.target.value })}
                  placeholder={share}
                  aria-label={share}
                  className='create-post-textarea'
                />
                
                <div className='create-post-actions'>
                  <label className='image-upload-label'>
                    📸 {t('Upload image','படம் சேர்க்க','చిత్రం జోడించండి','फ़ोटो जोड़ें')}
                    <input 
                      type='file' 
                      accept='image/*' 
                      onChange={this.handleImageUpload}
                      className='image-upload-input'
                    />
                  </label>
                  <select
                    value={newPostCategory}
                    aria-label={t('Topic','தலைப்பு','అంశం','विषय')}
                    onChange={(e) => this.setState({ newPostCategory: e.target.value })}
                    className='category-select'
                  >
                    {categories.filter(c => c !== 'All').map(cat => (
                      <option key={cat} value={cat}>{labels[cat]}</option>
                    ))}
                  </select>
                  <div className='create-post-buttons'>
                    <button
                      className='post-cancel-btn'
                      onClick={() => this.setState({ showNewPost: false, imagePreview: null, uploadedImage: null })}
                    >
                      {t('Cancel','ரத்து','రద్దు','रद्द करें')}
                    </button>
                    <button
                      className='post-submit-btn'
                      onClick={this.handleCreatePost}
                    >
                      {t('Post','பதிவிடு','పోస్ట్','भेजें')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* POSTS FEED */}
            {filteredPosts.length > 0 ? (
              <div className='posts-list'>
                {filteredPosts.map(post => this.renderPost(post))}
              </div>
            ) : (
              <div className='no-posts'>
                <p className='no-posts-emoji'>🔍</p>
                <p className='no-posts-text'>{t('No posts found','பதிவுகள் இல்லை','పోస్టులు లేవు','पोस्ट नहीं मिली')}</p>
                <p className='no-posts-hint'>{t('Try adjusting your filters','வடிகட்டியை மாற்றவும்','ఫిల్టర్లు మార్చండి','फ़िल्टर बदलें')}</p>
              </div>
            )}
          </section>
        </div>

      </div>
    )
  }
}

export default FarmSocialFeed