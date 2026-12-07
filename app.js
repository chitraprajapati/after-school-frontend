const API_BASE_URL = "https://m01039480-after-school.onrender.com";

const { createApp } = Vue;

createApp({
  data() {
    return {
      lessons: [],
      teachers: [],
      cart: [],
      showCart: false,
      loading: true,
      searchQuery: "",
      selectedTeacher: "",
      sortBy: "topic",
      sortOrder: "asc",
      checkoutName: "",
      checkoutPhone: "",
      orderConfirmed: false,
      confirmedName: "",
    };
  },

  computed: {
    // Core: Sort functionality (Subject, Location, Price, Spaces - Asc/Desc)
    sortedLessons() {
      const list = [...this.lessons];
      list.sort((a, b) => {
        let valA = a[this.sortBy];
        let valB = b[this.sortBy];

        if (typeof valA === "string") valA = valA.toLowerCase();
        if (typeof valB === "string") valB = valB.toLowerCase();

        if (valA < valB) return this.sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return this.sortOrder === "asc" ? 1 : -1;
        return 0;
      });
      return list;
    },

    // Cart Total Price
    cartTotal() {
      return this.cart.reduce((sum, item) => sum + Number(item.price), 0);
    },

    // Core: Regex Validation (Name = letters only, Phone = numbers only)
    isNameValid() {
      return /^[A-Za-z\s]+$/.test(this.checkoutName.trim());
    },
    isPhoneValid() {
      return /^[0-9]+$/.test(this.checkoutPhone.trim());
    },
    canCheckout() {
      return this.isNameValid && this.isPhoneValid && this.cart.length > 0;
    },
  },

  methods: {
    // Fetch all lessons from Back-End (GET /lessons)
    async fetchLessons() {
      this.loading = true;
      try {
        const res = await fetch(`${API_BASE_URL}/lessons`);
        const data = await res.json();
        this.lessons = data;
      } catch (err) {
        console.error("Error fetching lessons:", err);
      } finally {
        this.loading = false;
      }
    },

    // Challenge 2: Fetch all teachers (GET /teachers)
    async fetchTeachers() {
      try {
        const res = await fetch(`${API_BASE_URL}/teachers`);
        this.teachers = await res.json();
      } catch (err) {
        console.error("Error fetching teachers:", err);
      }
    },

    // Challenge 1: Back-End Search (GET /search?q=...)
    async searchLessons() {
      this.selectedTeacher = "";
      try {
        const res = await fetch(
          `${API_BASE_URL}/search?q=${encodeURIComponent(this.searchQuery)}`
        );
        this.lessons = await res.json();
      } catch (err) {
        console.error("Search error:", err);
      }
    },

    // Challenge 2: Filter lessons by selected teacher
    async filterByTeacher() {
      this.searchQuery = "";
      if (!this.selectedTeacher) {
        return this.fetchLessons();
      }
      try {
        const res = await fetch(
          `${API_BASE_URL}/teachers/${this.selectedTeacher}/lessons`
        );
        this.lessons = await res.json();
      } catch (err) {
        console.error("Teacher filter error:", err);
      }
    },

    // Core: Add to Cart
    addToCart(lesson) {
      if (lesson.space > 0) {
        lesson.space -= 1;
        this.cart.push({
          _id: lesson._id,
          topic: lesson.topic,
          location: lesson.location,
          price: lesson.price,
        });
      }
    },

    // Core: Remove from Cart (adds space back to lesson list)
    removeFromCart(index) {
      const removed = this.cart.splice(index, 1)[0];
      const original = this.lessons.find((l) => l._id === removed._id);
      if (original) {
        original.space += 1;
      }
      if (this.cart.length === 0) {
        this.showCart = false;
      }
    },

    toggleCart() {
      this.showCart = !this.showCart;
      if (!this.showCart) {
        this.orderConfirmed = false;
      }
    },

    // Core: Checkout -> POST /orders + PUT /lessons/:id
    async submitOrder() {
      if (!this.canCheckout) return;

      // Group cart items by lessonId to count spaces purchased per lesson
      const counts = {};
      this.cart.forEach((item) => {
        counts[item._id] = (counts[item._id] || 0) + 1;
      });

      const orderItems = Object.keys(counts).map((lessonId) => ({
        lessonId: lessonId,
        spaces: counts[lessonId],
      }));

      const orderPayload = {
        name: this.checkoutName.trim(),
        phone: this.checkoutPhone.trim(),
        lessonIDs: Object.keys(counts),
        numberOfSpaces: this.cart.length,
        items: orderItems,
        date: new Date().toISOString(),
      };

      try {
        // 1. POST new order
        await fetch(`${API_BASE_URL}/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderPayload),
        });

        // 2. PUT updated spaces for each ordered lesson
        for (const lessonId of Object.keys(counts)) {
          const lesson = this.lessons.find((l) => l._id === lessonId);
          if (lesson) {
            await fetch(`${API_BASE_URL}/lessons/${lessonId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ space: lesson.space }),
            });
          }
        }

        this.confirmedName = this.checkoutName.trim();
        this.orderConfirmed = true;
        this.cart = [];
        this.checkoutName = "";
        this.checkoutPhone = "";
      } catch (err) {
        console.error("Checkout error:", err);
        alert("Failed to submit order. Please try again.");
      }
    },

    // Helper: Get Teacher Name
    getTeacherName(teacherId) {
      const t = this.teachers.find((teacher) => teacher.teacherId === teacherId);
      return t ? `${t.firstName} ${t.lastName}` : "TBA";
    },

    // Helper: Font Awesome Icon per Subject
    getLessonIcon(topic) {
      const t = topic.toLowerCase();
      if (t.includes("math")) return "fa-solid fa-calculator";
      if (t.includes("english")) return "fa-solid fa-book-open";
      if (t.includes("computer") || t.includes("web")) return "fa-solid fa-laptop-code";
      if (t.includes("music")) return "fa-solid fa-music";
      if (t.includes("art")) return "fa-solid fa-palette";
      if (t.includes("physics")) return "fa-solid fa-atom";
      if (t.includes("robotics")) return "fa-solid fa-robot";
      if (t.includes("drama")) return "fa-solid fa-masks-theater";
      if (t.includes("spanish")) return "fa-solid fa-language";
      return "fa-solid fa-graduation-cap";
    },
  },

  mounted() {
    this.fetchLessons();
    this.fetchTeachers();
  },
}).mount("#app");
