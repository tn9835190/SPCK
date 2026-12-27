// Cấu hình API 1 (TheMealDB test key "1") và khóa phiên đăng nhập trong localStorage
const MEAL_URL = 'https://www.themealdb.com/api/json/v1/1/';
const USER_KEY = 'nutricook_current_user';

// Đọc thông tin người dùng hiện tại; nếu chưa đăng nhập thì chuyển về login.html
const user = JSON.parse(localStorage.getItem(USER_KEY));
if (!user) {
  location.href = 'login.html';
}

// Tách riêng khóa lưu thực đơn theo email để các tài khoản không ghi đè dữ liệu của nhau
const SAVED_KEY = `nutricook_saved_${user?.email || 'guest'}`;
const goal = Number(user?.dailyCalories) || 2000;

// Tham chiếu các phần tử DOM trên main.html
const userInfo = document.getElementById('userInfo');
const goalCalories = document.getElementById('goalCalories');
const totalCalories = document.getElementById('totalCalories');
const savedCount = document.getElementById('savedCount');
const calorieProgress = document.getElementById('calorieProgress');

const mealInput = document.getElementById('mealInput');
const categorySelect = document.getElementById('categorySelect');
const btnSearchMeal = document.getElementById('btnSearchMeal');
const btnRandomMeal = document.getElementById('btnRandomMeal');
const mealStatus = document.getElementById('mealStatus');
const mealResults = document.getElementById('mealResults');

const foodInput = document.getElementById('foodInput');
const btnSearchFood = document.getElementById('btnSearchFood');
const foodStatus = document.getElementById('foodStatus');
const foodResults = document.getElementById('foodResults');

const savedList = document.getElementById('savedList');
const btnClearSaved = document.getElementById('btnClearSaved');
const btnLogout = document.getElementById('btnLogout');

const mealModal = document.getElementById('mealModal');
const modalTitle = document.getElementById('modalTitle');
const modalImg = document.getElementById('modalImg');
const modalInstructions = document.getElementById('modalInstructions');
const btnCloseModal = document.getElementById('btnCloseModal');

// Hiển thị tên người dùng và mục tiêu calo ban đầu
userInfo.textContent = `Xin chào, ${user?.fullname || 'Người dùng'}`;
goalCalories.textContent = `${goal} kcal`;

// Đọc / ghi danh sách món và thực phẩm đã lưu trong localStorage
const getSaved = () => JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
const setSaved = (items) => {
  localStorage.setItem(SAVED_KEY, JSON.stringify(items));
  renderSaved();
};

// Tính tổng calo, cập nhật thanh tiến độ (tối đa 100%) và render danh sách đã lưu
function renderSaved() {
  const items = getSaved();
  const kcal = items.reduce((s, x) => s + (Number(x.calories) || 0), 0);

  savedCount.textContent = items.length;
  totalCalories.textContent = `${Math.round(kcal)} kcal`;
  calorieProgress.style.width = `${Math.min(100, (kcal / goal) * 100)}%`;

  savedList.innerHTML = items.length
    ? items.map((x, i) => `
        <li class="item">
          <div>
            <strong>${x.name}</strong>
            <div class="meta">${x.type} • ~${Math.round(x.calories)} kcal</div>
          </div>
          <button class="btn btn-danger btn-sm" onclick="removeItem(${i})">Xóa</button>
        </li>`).join('')
    : '<li class="item"><span class="meta">Chưa có món hoặc thực phẩm nào được lưu.</span></li>';
}

// Xóa một mục khỏi thực đơn theo chỉ số
window.removeItem = (i) => {
  const items = getSaved();
  items.splice(i, 1);
  setSaved(items);
};

// Thêm một mục mới vào thực đơn
window.saveEntry = (entry) => setSaved([...getSaved(), entry]);

// API 1 (TheMealDB): tìm món theo tên, lọc theo danh mục hoặc lấy ngẫu nhiên
async function fetchMeals({ query = '', category = '', random = false } = {}) {
  mealStatus.textContent = 'Đang tải danh sách món ăn...';
  mealResults.innerHTML = '';

  try {
    // Thứ tự ưu tiên: random > category > search theo tên
    const ep = random
      ? 'random.php'
      : category
        ? `filter.php?c=${encodeURIComponent(category)}`
        : `search.php?s=${encodeURIComponent(query.trim() || 'chicken')}`;

    const res = await fetch(MEAL_URL + ep);
    const { meals = [] } = await res.json();

    if (!meals?.length) {
      mealStatus.textContent = 'Không tìm thấy món phù hợp.';
      return;
    }

    mealStatus.textContent = `Tìm thấy ${meals.length} món ăn.`;
    // Lưu ý: filter.php không trả sẵn kcal nên bản demo gán tạm 520 kcal khi lưu
    mealResults.innerHTML = meals.slice(0, 6).map(m => `
      <article class="meal-card">
        <img src="${m.strMealThumb}" alt="${m.strMeal}">
        <div class="meal-body">
          <div class="meal-title">${m.strMeal}</div>
          <span class="meta">${m.strCategory || 'Món ăn'}</span>
          <div class="meal-actions">
            <button class="btn btn-ghost btn-sm" onclick="openMeal('${m.idMeal}')">Công thức</button>
            <button class="btn btn-brand btn-sm" onclick='saveEntry(${JSON.stringify({ name: m.strMeal, type: 'Công thức', calories: 520 })})'>+ Lưu</button>
          </div>
        </div>
      </article>`).join('');
  } catch {
    mealStatus.textContent = 'Lỗi khi kết nối TheMealDB API.';
  }
}

// Tra cứu chi tiết công thức theo idMeal và mở modal
window.openMeal = async (id) => {
  const res = await fetch(`${MEAL_URL}lookup.php?i=${encodeURIComponent(id)}`);
  const { meals = [] } = await res.json();
  const m = meals[0];
  if (!m) return;

  modalTitle.textContent = m.strMeal;
  modalImg.src = m.strMealThumb;
  modalInstructions.textContent = m.strInstructions || 'Chưa có hướng dẫn.';
  mealModal.classList.add('open');
};

// API 2 (Open Food Facts): tra cứu dinh dưỡng ước tính trên 100g
async function fetchFood(q) {
  const query = q.trim();
  if (!query) return;

  foodStatus.textContent = 'Đang tra cứu dinh dưỡng...';
  foodResults.innerHTML = '';

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=4`;
    const res = await fetch(url);
    const { products = [] } = await res.json();

    if (!products.length) {
      foodStatus.textContent = 'Không tìm thấy thực phẩm.';
      return;
    }

    foodStatus.textContent = 'Kết quả ước tính trên 100g:';
    foodResults.innerHTML = products.map(p => {
      const name = p.product_name || 'Thực phẩm';
      const n = p.nutriments || {};
      const kcal = Number(n['energy-kcal_100g'] || n['energy-kcal'] || 0);

      return `
        <div class="item item-col">
          <strong>${name}</strong>
          <div class="nutrition-tags">
            <span class="tag">${Math.round(kcal)} kcal</span>
            <span class="tag">Đạm: ${Number(n.proteins_100g || 0).toFixed(1)}g</span>
            <span class="tag">Carb: ${Number(n.carbohydrates_100g || 0).toFixed(1)}g</span>
            <span class="tag">Béo: ${Number(n.fat_100g || 0).toFixed(1)}g</span>
          </div>
          <button class="btn btn-brand btn-sm" onclick='saveEntry(${JSON.stringify({ name, type: 'Thực phẩm (100g)', calories: kcal })})'>+ Thêm vào thực đơn</button>
        </div>`;
    }).join('');
  } catch {
    foodStatus.textContent = 'Lỗi khi kết nối Open Food Facts API.';
  }
}

// Gắn sự kiện điều khiển
btnSearchMeal.onclick = () => fetchMeals({ query: mealInput.value, category: categorySelect.value });
btnRandomMeal.onclick = () => fetchMeals({ random: true });
btnSearchFood.onclick = () => fetchFood(foodInput.value);
btnCloseModal.onclick = () => mealModal.classList.remove('open');
btnClearSaved.onclick = () => setSaved([]);
btnLogout.onclick = () => {
  localStorage.removeItem(USER_KEY);
  location.href = 'login.html';
};

// Nạp dữ liệu thực đơn đã lưu và danh sách món mặc định khi mở trang
renderSaved();
fetchMeals({ query: 'chicken' });