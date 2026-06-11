class WeatherApp {
    constructor() {
        this.API_KEY = 'b41c2e17a17155754a2e725a2692ddcc'; 
        this.BASE_URL = 'https://api.openweathermap.org/data/2.5';
        this.currentUnit = 'celsius';
        this.currentWeatherData = null;
        this.searchHistory = JSON.parse(localStorage.getItem('weatherHistory')) || ['New York', 'London', 'Tokyo'];
        
        
        this.initializeElements();
        this.bindEvents();
        this.init();
    }

    initializeElements() {
        this.WaterTemp = document.getElementById('water-temp');
        this.cityInput = document.getElementById('city-input');
        this.searchBtn = document.getElementById('search-btn');
        this.locationBtn = document.getElementById('location-btn');
        this.cityName = document.getElementById('city-name');
        this.currentDate = document.getElementById('current-date');
        this.tempValue = document.getElementById('temp-value');
        this.weatherImg = document.getElementById('weather-img');
        this.weatherDesc = document.getElementById('weather-description');
        this.feelsLike = document.getElementById('feels-like');
        this.humidity = document.getElementById('humidity');
        this.windSpeed = document.getElementById('wind-speed');
        this.forecastList = document.getElementById('forecast-list');
        this.historyList = document.getElementById('history-list');
        this.unitButtons = document.querySelectorAll('.unit-btn');
    }

    bindEvents() {
        this.searchBtn.addEventListener('click', () => this.handleSearch());
        this.cityInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSearch();
        });
        this.locationBtn.addEventListener('click', () => this.getLocationWeather());
        
        this.unitButtons.forEach(btn => {
            btn.addEventListener('click', () => this.handleUnitChange(btn));
        });

        this.weatherImg.onerror = () => {
            this.weatherImg.src = 'https://openweathermap.org/img/wn/01d@2x.png';
        };
    }

    formatDate(date) {
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        return date.toLocaleDateString('en-US', options);
    }

    convertTemp(kelvin, toUnit) {
        if (toUnit === 'celsius') {
            return Math.round(kelvin - 273.15);
        } else {
            return Math.round((kelvin - 273.15) * 9/5 + 32);
        }
    }

    updateHistory(city) {
        const normalizedCity = city.trim();
        if (!this.searchHistory.includes(normalizedCity)) {
            this.searchHistory.unshift(normalizedCity);
            if (this.searchHistory.length > 5) {
                this.searchHistory.pop();
            }
            localStorage.setItem('weatherHistory', JSON.stringify(this.searchHistory));
            this.renderHistory();
        }
    }

    renderHistory() {
        this.historyList.innerHTML = '';
        this.searchHistory.forEach(city => {
            const item = document.createElement('div');
            item.className = 'history-item';
            item.textContent = city;
            item.addEventListener('click', () => this.fetchWeather(city));
            this.historyList.appendChild(item);
        });
    }

    showLoading() {
        this.tempValue.textContent = '...';
        this.weatherDesc.textContent = 'Loading...';
        this.feelsLike.textContent = '--';
        this.humidity.textContent = '--';
        this.windSpeed.textContent = '--';
    }

    async fetchWeather(city) {
        try {
            this.showLoading();
            
            // Убрано &units=metric - получаем Kelvin
            const currentResponse = await fetch(
                `${this.BASE_URL}/weather?q=${city}&appid=${this.API_KEY}&lang=en`
            );
            
            if (!currentResponse.ok) {
                if (currentResponse.status === 401) {
                    throw new Error('Invalid API key. Please register on OpenWeatherMap');
                }
                if (currentResponse.status === 404) {
                    throw new Error('City not found. Please check the name');
                }
                throw new Error(`API Error: ${currentResponse.status}`);
            }
            
            const currentData = await currentResponse.json();
            
            const forecastResponse = await fetch(
                `${this.BASE_URL}/forecast?q=${city}&appid=${this.API_KEY}&lang=en&cnt=40`
            );
            
            if (!forecastResponse.ok) {
                throw new Error('Failed to fetch forecast');
            }
            
            const forecastData = await forecastResponse.json();
            
            this.currentWeatherData = { current: currentData, forecast: forecastData };
            this.updateUI(this.currentWeatherData);
            this.updateHistory(city);
            
        } catch (error) {
            console.error('Error:', error);
            this.showError(error.message);
        }
    }

    async getLocationWeather() {
        if (!navigator.geolocation) {
            this.showError('Geolocation is not supported by your browser');
            return;
        }
        
        this.cityName.textContent = "Detecting location...";
        this.tempValue.textContent = "...";
        
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    
                    const response = await fetch(
                        `${this.BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${this.API_KEY}&lang=en`
                    );
                    
                    if (!response.ok) {
                        throw new Error('Failed to fetch weather data');
                    }
                    
                    const data = await response.json();
                    const locationName = data.name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
                    
                    const forecastResponse = await fetch(
                        `${this.BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${this.API_KEY}&lang=en&cnt=40`
                    );
                    
                    if (!forecastResponse.ok) {
                        throw new Error('Failed to fetch forecast');
                    }
                    
                    const forecastData = await forecastResponse.json();
                    
                    this.currentWeatherData = { current: data, forecast: forecastData };
                    this.updateUI(this.currentWeatherData);
                    this.updateHistory(locationName);
                    
                } catch (error) {
                    console.error('Geolocation error:', error);
                    this.showError('Failed to get weather for your location. Please enter city manually.');
                    this.fetchWeather('New York');
                }
            },
            (error) => {
                console.error('Geolocation permission error:', error);
                let message = 'Failed to detect location';
                if (error.code === error.PERMISSION_DENIED) {
                    message = 'Please allow location access in browser settings';
                }
                this.showError(message);
                this.fetchWeather('New York');
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }

    updateUI(data) {
        const { current } = data;
        
        this.cityName.textContent = current.name || "Unknown City";
        this.currentDate.textContent = this.formatDate(new Date());
        
        // Используем convertTemp для конвертации из Kelvin
        this.tempValue.textContent = this.convertTemp(current.main.temp, this.currentUnit);
        
        const iconCode = current.weather[0].icon;
        this.weatherImg.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
        this.weatherImg.alt = current.weather[0].description;
        this.weatherDesc.textContent = current.weather[0].description.charAt(0).toUpperCase() + 
                                      current.weather[0].description.slice(1);
        
        // Конвертируем feels_like из Kelvin
        const feelsLikeTemp = this.convertTemp(current.main.feels_like, this.currentUnit);
        this.feelsLike.textContent = `${feelsLikeTemp}°${this.currentUnit === 'celsius' ? 'C' : 'F'}`;
        
        this.humidity.textContent = `${current.main.humidity}%`;
        this.windSpeed.textContent = `${Math.round(current.wind.speed)} m/s`;
        
        this.renderForecast(data.forecast);
    }
    
    renderForecast(forecastData) {
        this.forecastList.innerHTML = '';
        
        if (!forecastData || !forecastData.list) {
            this.forecastList.innerHTML = '<p class="error">Forecast unavailable</p>';
            return;
        }
        
        const dailyForecasts = [];
        const addedDates = new Set(); 
        
        for (let i = 0; i < forecastData.list.length; i++) {
            const forecast = forecastData.list[i];
            const date = new Date(forecast.dt * 1000);
            const dateKey = date.toLocaleDateString(); 
            
            const hours = date.getHours();
            if (!addedDates.has(dateKey) && hours >= 11 && hours <= 15) {
                dailyForecasts.push(forecast);
                addedDates.add(dateKey);
                
                if (dailyForecasts.length >= 5) break;
            }
        }
        
        if (dailyForecasts.length < 5) {
            addedDates.clear();
            dailyForecasts.length = 0;
            
            for (let i = 0; i < forecastData.list.length; i++) {
                const forecast = forecastData.list[i];
                const date = new Date(forecast.dt * 1000);
                const dateKey = date.toLocaleDateString();
                
                if (!addedDates.has(dateKey)) {
                    dailyForecasts.push(forecast);
                    addedDates.add(dateKey);
                    
                    if (dailyForecasts.length >= 5) break;
                }
            }
        }
        
        dailyForecasts.forEach(forecast => {
            const date = new Date(forecast.dt * 1000);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            const dayNumber = date.getDate();
            const month = date.toLocaleDateString('en-US', { month: 'short' });
            
            const temp = this.convertTemp(forecast.main.temp, this.currentUnit);
            
            const dayElement = document.createElement('div');
            dayElement.className = 'forecast-day';
            dayElement.innerHTML = `
                <p><strong>${dayName}</strong></p>
                <p>${month} ${dayNumber}</p>
                <img src="https://openweathermap.org/img/wn/${forecast.weather[0].icon}.png" 
                     alt="${forecast.weather[0].description}">
                <p>${temp}°${this.currentUnit === 'celsius' ? 'C' : 'F'}</p>
                <p>${forecast.weather[0].description}</p>
            `;
            
            this.forecastList.appendChild(dayElement);
        });
    }

    handleSearch() {
        const city = this.cityInput.value.trim();
        if (city) {
            this.fetchWeather(city);
            this.cityInput.value = '';
        } else {
            this.showError('Please enter a city name');
        }
    }

    handleUnitChange(btn) {
        this.unitButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentUnit = btn.dataset.unit;
        
        if (this.currentWeatherData) {
            const tempKelvin = this.currentWeatherData.current.main.temp;
            const temp = this.convertTemp(tempKelvin, this.currentUnit);
            this.tempValue.textContent = temp;
            
            const feelsLikeKelvin = this.currentWeatherData.current.main.feels_like;
            const feelsLike = this.convertTemp(feelsLikeKelvin, this.currentUnit);
            this.feelsLike.textContent = `${feelsLike}°${this.currentUnit === 'celsius' ? 'C' : 'F'}`;
            
            this.renderForecast(this.currentWeatherData.forecast);
        }
    }

    init() {
        this.renderHistory();
        const firstCity = this.searchHistory[0] || 'New York';
        this.fetchWeather(firstCity);

        console.log('%c🌤️ Weather Dashboard Loaded!', 'color: #26d0ce; font-size: 16px; font-weight: bold;');
        console.log('Type "weatherApp.fetchWeather(\"London\")" in console to test');
    }
}
document.addEventListener('DOMContentLoaded', () => {
    window.weatherApp = new WeatherApp();
});